import { analyzeTopology } from './topology';
import type { TopologyInfo } from './topology';
import type { Comp, CompType, SimResult, Wire } from './types';
import { NAMES } from './types';

export type Grade = '1AM' | '2AM' | '3AM' | '4AM';

export const GRADE_ORDER: Grade[] = ['1AM', '2AM', '3AM', '4AM'];

export interface GradePlanEntry {
  label: string;
  summary: string;
  allowed: CompType[];
  exerciseIds: string[];
}

/** جدول المنهاج الموحّد للمستويات الأربعة — المصدر الوحيد لتحديد العناصر المسموحة وتمارين كل مستوى */
export const GRADE_PLAN: Record<Grade, GradePlanEntry> = {
  '1AM': {
    label: 'السنة الأولى متوسط',
    summary: 'الدارة البسيطة، القاطعة، المصباحان على التسلسل وعلى التفرع، وتفادي الدارة المستقصرة.',
    allowed: ['battery', 'switch', 'lamp'],
    exerciseIds: ['1am-1', '1am-2', '1am-3', '1am-4', '1am-5', '1am-6'],
  },
  '2AM': {
    label: 'السنة الثانية متوسط',
    summary: 'أجهزة القياس: الأمبيرمتر على التسلسل، الفولطمتر على التفرع، وشدة التيار والتوتر.',
    allowed: ['battery', 'switch', 'lamp', 'ammeter', 'voltmeter'],
    exerciseIds: ['2am-1', '2am-2', '2am-3', '2am-4', '2am-5', '2am-6'],
  },
  '3AM': {
    label: 'السنة الثالثة متوسط',
    summary: 'قانون أوم، المقاومة الكهربائية، حماية المصباح، والربط المختلط.',
    allowed: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    exerciseIds: ['3am-1', '3am-2', '3am-3', '3am-4', '3am-5', '3am-6'],
  },
  '4AM': {
    label: 'السنة الرابعة متوسط',
    summary: 'تشخيص الأعطال، الربط المختلط، حساب الاستطاعة P = U·I، وتصميم دارات بمعطيات محددة.',
    allowed: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    exerciseIds: ['4am-1', '4am-2', '4am-3', '4am-4', '4am-5', '4am-6'],
  },
};

export type Params = Record<string, number>;

export interface EvalContext {
  comps: Comp[];
  wires: Wire[];
  sim: SimResult;
  topo: TopologyInfo;
  params: Params;
  toleranceScale: number;
}

export interface Rule {
  id: string;
  label: string;
  test: (ctx: EvalContext) => boolean;
}

export interface NumericQuestion {
  id: string;
  label: string;
  unit: 'V' | 'A' | 'mA' | 'Ω' | 'W';
  expected: (ctx: EvalContext) => number | null;
  relTol?: number;
  absTol?: number;
}

export interface Exercise {
  id: string;
  grade: Grade;
  level: number;
  skill: string;
  title: string;
  goal: string;
  lesson: string;
  guidance: 'steps' | 'goal' | 'goal+limits' | 'open';
  palette: CompType[];
  max: Partial<Record<CompType, number>>;
  start?: { comps: Comp[]; wires: Wire[] };
  params?: (seed: number) => Params;
  rules: Rule[];
  hints: string[];
  solution: { comps: Comp[]; wires: Wire[] };
  steps?: string[];
  maxHint?: number;
  questions?: NumericQuestion[];
  remedialFor?: string;
  buildStart?: (p: Params) => { comps: Comp[]; wires: Wire[] };
  buildSolution?: (p: Params) => { comps: Comp[]; wires: Wire[] };
  formatGoal?: (p: Params) => string;
}

export interface ResolvedExercise extends Exercise {
  seed: number;
  resolvedParams: Params;
  toleranceScale: number;
  effectiveMaxHint: number;
}

export type DiagnosticCode =
  | 'short'
  | 'loose_or_dangling'
  | 'missing_comp'
  | 'open_switch'
  | 'wrong_meter'
  | 'wrong_topology'
  | 'wrong_value';

export interface Diagnostic {
  code: DiagnosticCode;
  message: string;
  ids?: string[];
}

export interface RuleResult {
  id: string;
  label: string;
  ok: boolean;
}

export interface AnswerEvaluation {
  id: string;
  label: string;
  unit: string;
  ok: boolean;
  expected: number | null;
}

export interface ExerciseEvaluation {
  solved: boolean;
  rules: RuleResult[];
  diagnostics: Diagnostic[];
  answers: AnswerEvaluation[];
  highlightIds: string[];
}

/** مولد أعداد شبه عشوائية ببذرة حتمية */
export function seededRand(seed: number): () => number {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(seed: number, list: readonly T[]): T {
  const idx = Math.floor(seededRand(seed)() * list.length);
  return list[Math.max(0, Math.min(list.length - 1, idx))];
}

// ---------- أدوات مساعدة نقية لبناء القواعد ----------
const countOf = (comps: Comp[], t: CompType) => comps.filter((c) => c.t === t).length;
const ofType = (comps: Comp[], t: CompType) => comps.filter((c) => c.t === t);
const normalGlow = (c: Comp, sim: SimResult) => {
  const r = sim.results[c.id];
  const v = c.V ?? 6;
  return !!r && r.o > 0 && Math.abs(Math.abs(r.dv) - v) <= v * 0.1 + 0.05 && !sim.overvolt.includes(c.id);
};
const anyClosed = (ctx: EvalContext) => ctx.sim.status === 'closed';
const allLampsLit = (ctx: EvalContext) => {
  const ls = ofType(ctx.comps, 'lamp');
  return ls.length > 0 && ls.every((l) => (ctx.sim.results[l.id]?.o ?? 0) > 0);
};
const allLampsNormal = (ctx: EvalContext) => {
  const ls = ofType(ctx.comps, 'lamp');
  return ls.length > 0 && ls.every((l) => normalGlow(l, ctx.sim));
};
const lampsInSeries = (ctx: EvalContext) => {
  const ls = ofType(ctx.comps, 'lamp');
  return ls.length >= 2 && ls.every((l) => ctx.topo.inSeries(ls[0].id, l.id));
};
const lampsInDirectParallel = (ctx: EvalContext) => {
  const ls = ofType(ctx.comps, 'lamp');
  return ls.length >= 2 && ctx.topo.inParallel(ls[0].id, ls[1].id);
};
const ammetersInSeriesWithLamps = (ctx: EvalContext) => {
  const ams = ofType(ctx.comps, 'ammeter');
  const ls = ofType(ctx.comps, 'lamp');
  return ams.length > 0 && ls.length > 0 && ams.every((a) => !ctx.topo.ammeterInParallel(a.id) && ls.some((l) => ctx.topo.inSeries(a.id, l.id)));
};
const voltmeterAcrossAny = (ctx: EvalContext, t: CompType) => {
  const vs = ofType(ctx.comps, 'voltmeter');
  const ts = ofType(ctx.comps, t);
  return vs.length > 0 && ts.length > 0 && vs.every((v) => ts.some((target) => ctx.topo.voltmeterAcrossComp(v.id, target.id)));
};

const cloneCircuit = (s: { comps: Comp[]; wires: Wire[] }): { comps: Comp[]; wires: Wire[] } => ({
  comps: s.comps.map((c) => ({ ...c })),
  wires: s.wires.map((w) => ({
    a: Array.isArray(w.a) ? [w.a[0], w.a[1]] : w.a,
    b: Array.isArray(w.b) ? [w.b[0], w.b[1]] : w.b,
    ...(w.corner ? { corner: w.corner } : {}),
  })),
});

// ==================== المنهاج التفصيلي للمستويات الأربعة ====================

const CORE_EXERCISES: Exercise[] = [
  // ---------- 1AM ----------
  {
    id: '1am-1',
    grade: '1AM',
    level: 1,
    skill: 'simple_circuit',
    title: 'أضئ المصباح',
    goal: 'ركّب دارة كهربائية بسيطة تضم مولداً وقاطعة مغلقة ومصباحاً واحداً حتى يضيء المصباح.',
    formatGoal: (p) => `ركّب دارة بسيطة بمولد (${p.V} V) وقاطعة ومصباح (${p.V} V) حتى يضيء المصباح بتألق عادي.`,
    lesson: 'تتكوّن الدارة الكهربائية البسيطة من حلقة مغلقة تضم مولداً وقاطعة ومصباحاً موصولة بأسلاك توصيل.',
    guidance: 'steps',
    steps: [
      'أضف مولداً وقاطعة ومصباحاً من القائمة الجانبية.',
      'صِل القطب الموجب للمولد بالقاطعة، ثم القاطعة بالمصباح، ثم عد للقطب السالب.',
      'انقر على القاطعة لإغلاقها فيضيء المصباح.',
    ],
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 1 },
    params: (seed) => ({ V: pick(seed, [4.5, 6]) }),
    rules: [
      { id: 'has-battery', label: 'وجود مولد (بطارية)', test: (ctx) => countOf(ctx.comps, 'battery') === 1 },
      { id: 'has-switch', label: 'وجود قاطعة', test: (ctx) => countOf(ctx.comps, 'switch') === 1 },
      { id: 'has-lamp', label: 'وجود مصباح واحد', test: (ctx) => countOf(ctx.comps, 'lamp') === 1 },
      { id: 'closed', label: 'الدارة مغلقة ويمرّ تيار', test: anyClosed },
      { id: 'lit', label: 'المصباح مشتعل', test: allLampsLit },
    ],
    hints: [
      'تحتاج الدارة البسيطة إلى حلقة متصلة من قطب المولد الموجب إلى السالب.',
      'تأكد من إغلاق القاطعة وتوصيل جميع أقطاب المولد والقاطعة والمصباح.',
      'اربط المولد ← القاطعة ← المصباح ← المولد في حلقة واحدة مغلقة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 4.5 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: p.V },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '1am-2',
    grade: '1AM',
    level: 1,
    skill: 'open_circuit_fix',
    title: 'أصلح دارة مفتوحة',
    goal: 'أكمل السلك الناقص وأغلق القاطعة لتشتعل الدارة.',
    lesson: 'تتوقف الدارة عن العمل عند وجود انقطاع في الأسلاك أو عندما تكون القاطعة مفتوحة.',
    guidance: 'steps',
    steps: [
      'لاحظ الطرفين غير الموصولين بين المصباح والقطب السالب للمولد.',
      'أضف سلك توصيل لإكمال الحلقة، ثم أغلق القاطعة.',
    ],
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 1 },
    params: (seed) => ({ V: pick(seed, [4.5, 6]) }),
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 4.5 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
      ],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: p.V },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
      ],
    }),
    rules: [
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
      { id: 'lit', label: 'المصباح مشتعل', test: allLampsLit },
    ],
    hints: [
      'لا يمرّ التيار إلا في حلقة كهربائية مغلقة بالكامل.',
      'افحص الطرف الحرّ في المصباح والمولد وأغلق القاطعة.',
      'مدّ سلكاً من الطرف الثاني للمصباح إلى القطب السالب (−) للمولد وأغلق القاطعة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 4.5 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: p.V },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '1am-3',
    grade: '1AM',
    level: 2,
    skill: 'series_lamps',
    title: 'مصباحان على التسلسل',
    goal: 'ركّب مصباحين على التسلسل مع مولد وقاطعة بحيث يضيء المصباحان في حلقة واحدة.',
    lesson: 'في الربط على التسلسل تُوصَل العناصر الواحد تلو الآخر في حلقة واحدة، فيمرّ فيها التيار نفسه.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 2 },
    params: (seed) => ({ V: pick(seed, [6, 9, 12]) }),
    rules: [
      { id: 'two-lamps', label: 'وجود مصباحين', test: (ctx) => countOf(ctx.comps, 'lamp') === 2 },
      { id: 'has-sw', label: 'وجود قاطعة ومولد', test: (ctx) => countOf(ctx.comps, 'battery') === 1 && countOf(ctx.comps, 'switch') === 1 },
      { id: 'series', label: 'المصباحان موصولان على التسلسل', test: lampsInSeries },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الربط على التسلسل يعني تشكل مسار واحد وحلقة واحدة دون تفرّع.',
      'صِل قطب المصباح الأول بقطب المصباح الثاني مباشرة دون مشاركة عقدة ثالثة.',
      'المولد ← القاطعة ← المصباح الأول ← المصباح الثاني ← المولد.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 400, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 600, y: 250, r: 0, V: 4.5 },
        { id: 'c4', t: 'lamp', x: 800, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: '1am-4',
    grade: '1AM',
    level: 3,
    skill: 'parallel_lamps',
    title: 'مصباحان على التفرع',
    goal: 'ركّب مصباحين على التفرع مع مولد وقاطعة بحيث يضيء المصباحان بتألق عادي.',
    formatGoal: (p) => `ركّب مصباحين (${p.V} V) على التفرع مع مولد (${p.V} V) وقاطعة بحيث يتألقان بتألق عادي.`,
    lesson: 'في الربط على التفرع يشترك المصباحان في نقطتي التوصيل نفسيهما، فيأخذ كل منهما توتر المولد كاملاً.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 2 },
    params: (seed) => ({ V: pick(seed, [4.5, 6]) }),
    rules: [
      { id: 'two-lamps', label: 'وجود مصباحين', test: (ctx) => countOf(ctx.comps, 'lamp') === 2 },
      { id: 'has-sw', label: 'وجود قاطعة ومولد', test: (ctx) => countOf(ctx.comps, 'battery') === 1 && countOf(ctx.comps, 'switch') === 1 },
      { id: 'parallel', label: 'المصباحان موصولان على التفرع', test: lampsInDirectParallel },
      { id: 'normal', label: 'المصباحان مشتعلان بتألق عادي', test: (ctx) => anyClosed(ctx) && allLampsNormal(ctx) },
    ],
    hints: [
      'في الربط على التفرع يتفرع التيار إلى مسارين متوازيين بين العقدتين نفسيهما.',
      'اربط قطبي المصباح الثاني مع قطبي المصباح الأول نفسه، مع توافق التوتر الاسمي.',
      'صِل المولد بالقاطعة، ثم تفرّع من بعد القاطعة إلى المصباحين واجتمع عند القطب السالب.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 300, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 300, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 600, y: 200, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 600, y: 400, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 300, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 600, y: 200, r: 0, V: p.V },
        { id: 'c4', t: 'lamp', x: 600, y: 400, r: 0, V: p.V },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '1am-5',
    grade: '1AM',
    level: 4,
    skill: 'short_circuit_fix',
    title: 'أصلح دارة مستقصرة',
    goal: 'الدارة تبدأ بسلك قِصر يربط قطبي المولد مباشرة. احذف سلك القِصر ليضيء المصباح بأمان.',
    lesson: 'استقصار المولد يحدث عند ربط قطبيه بسلك مباشرة، ما يسبب تياراً خطيراً وانطفاء المصباح.',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 1 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c1.1', b: 'c1.0' },
      ],
    },
    rules: [
      { id: 'no-short', label: 'زوال القِصر الكهربائي', test: (ctx) => ctx.sim.status !== 'short' },
      { id: 'closed', label: 'الدارة مغلقة وآمنة', test: anyClosed },
      { id: 'lit', label: 'المصباح مشتعل بتألق عادي', test: allLampsNormal },
    ],
    hints: [
      'ابحث عن السلك الذي يتجاوز المصباح ويصل قطبَي المولد مباشرة.',
      'حدّد السلك الواصل بين قطبي المولد (+) و(−) واضغط Delete.',
      'احذف سلك الاستقصار الواصل مباشرة بين قطبي المولد لتعود الحلقة عبر المصباح.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: '1am-6',
    grade: '1AM',
    level: 5,
    skill: 'independent_parallel',
    title: 'تحدٍّ: مصباحان بقاطعة خاصة لكل منهما',
    goal: 'ركّب مصباحين على التفرع بمولد واحد، ولكل مصباح قاطعته الخاصة تتحكم فيه وحده، مع إضاءتهما معاً.',
    lesson: 'لوضع كل جهاز تحت تحكم مستقل نضعه في فرع متفرع مستقل مع قاطعة على التسلسل في الفرع نفسه.',
    guidance: 'open',
    maxHint: 2,
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 2, lamp: 2 },
    rules: [
      { id: 'counts', label: 'مولد واحد وقاطعتان ومصباحان', test: (ctx) => countOf(ctx.comps, 'battery') === 1 && countOf(ctx.comps, 'switch') === 2 && countOf(ctx.comps, 'lamp') === 2 },
      {
        id: 'own-branches',
        label: 'كل مصباح في فرع متفرع مستقل مع قاطعته',
        test: (ctx) => {
          const ls = ofType(ctx.comps, 'lamp');
          const sws = ofType(ctx.comps, 'switch');
          if (ls.length !== 2 || sws.length !== 2) return false;
          const b0 = ctx.topo.branches.find((b) => b.comps.some((c) => c.id === ls[0].id));
          const b1 = ctx.topo.branches.find((b) => b.comps.some((c) => c.id === ls[1].id));
          if (!b0 || !b1 || b0.groupId === b1.groupId || !b0.endpoints || !b1.endpoints) return false;
          if (b0.endpoints[0] !== b1.endpoints[0] || b0.endpoints[1] !== b1.endpoints[1]) return false;
          const hasOneSw = (b: typeof b0) => b.comps.filter((c) => c.t === 'switch').length === 1 && b.comps.filter((c) => c.t === 'lamp').length === 1;
          return hasOneSw(b0) && hasOneSw(b1);
        },
      },
      { id: 'both-lit', label: 'المصباحان مشتعلان معاً', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'فكّر في فرعين متوازيين يبدأان من قطبي المولد، في كل فرع مصباح وقاطعة.',
      'تأكّد من عدم وضع أي قاطعة في الفرع الرئيسي؛ يجب أن تكون كل قاطعة في فرع واحد مع مصباحها.',
      'الفرع 1: المولد(+) ← قاطعة 1 ← مصباح 1 ← المولد(−). الفرع 2: المولد(+) ← قاطعة 2 ← مصباح 2 ← المولد(−)، وأغلق القاطعتين.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 300, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 425, y: 200, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 200, r: 0, V: 6 },
        { id: 'c4', t: 'switch', x: 425, y: 400, r: 0, on: true },
        { id: 'c5', t: 'lamp', x: 650, y: 400, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c1.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    },
  },

  // ---------- 2AM ----------
  {
    id: '2am-1',
    grade: '2AM',
    level: 1,
    skill: 'ammeter_series',
    title: 'الأمبيرمتر على التسلسل',
    goal: 'وصّل أمبيرمتراً على التسلسل مع مصباح ومولد وقاطعة لقياس شدة التيار.',
    lesson: 'يربط الأمبيرمتر دائماً على التسلسل في الحلقة الكهربائية لأن مقاومته الداخلية مهملة.',
    guidance: 'steps',
    steps: [
      'ركّب مولداً وقاطعة ومصباحاً وأمبيرمتراً.',
      'اجعل الأمبيرمتر داخل الحلقة نفسها على التسلسل (وليس عبر طرفي عنصر).',
      'أغلق القاطعة لقراءة الشدة.',
    ],
    palette: ['battery', 'switch', 'lamp', 'ammeter'],
    max: { battery: 1, switch: 1, lamp: 1, ammeter: 1 },
    rules: [
      { id: 'has-am', label: 'وجود أمبيرمتر', test: (ctx) => countOf(ctx.comps, 'ammeter') === 1 },
      { id: 'am-series', label: 'الأمبيرمتر موصول على التسلسل مع المصباح', test: ammetersInSeriesWithLamps },
      { id: 'closed', label: 'الدارة مغلقة والمصباح مشتعل', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الأمبيرمتر يقيس التيار المارّ عبره، لذا يجب أن يكون جزءاً من الحلقة الواحدة.',
      'تجنّب توصيل الأمبيرمتر بالتوازي مع المصباح أو المولد لأنه يسبب قِصراً.',
      'المولد ← القاطعة ← الأمبيرمتر ← المصباح ← المولد.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 725, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: '2am-2',
    grade: '2AM',
    level: 2,
    skill: 'voltmeter_parallel',
    title: 'الفولطمتر على التفرع',
    goal: 'وصّل فولطمتراً على التفرع بين طرفي المصباح لقياس التوتر الكهربائي.',
    lesson: 'يربط الفولطمتر دائماً على التفرع بين طرفي العنصر المراد قياس توتره لأن مقاومته كبيرة جداً.',
    guidance: 'steps',
    steps: [
      'ركّب دارة بسيطة بمولد وقاطعة ومصباح.',
      'صِل قطبي الفولطمتر مباشرة بقطبي المصباح على التفرع.',
      'أغلق القاطعة لتظهر قراءة التوتر.',
    ],
    palette: ['battery', 'switch', 'lamp', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, voltmeter: 1 },
    rules: [
      { id: 'has-vm', label: 'وجود فولطمتر', test: (ctx) => countOf(ctx.comps, 'voltmeter') === 1 },
      { id: 'vm-par', label: 'الفولطمتر موصول على التفرع عبر المصباح', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'closed', label: 'الدارة مغلقة والمصباح مشتعل', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الفولطمتر يقيس فرق الكمون بين نقطتين، لذا يربط على التفرع.',
      'تأكّد من أن الفولطمتر ليس داخل الحلقة الرئيسية بل موصول بمربطي المصباح.',
      'اربط المولد ← القاطعة ← المصباح ← المولد، ثم أوصل مربطي الفولطمتر بمربطي المصباح.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 225, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 425, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
        { id: 'c4', t: 'voltmeter', x: 650, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c4.0', b: 'c3.0' },
        { a: 'c4.1', b: 'c3.1' },
      ],
    },
  },
  {
    id: '2am-3',
    grade: '2AM',
    level: 3,
    skill: 'measure_both',
    title: 'الجهازان معاً وتسجيل القراءتين',
    goal: 'ركّب دارة فيها أمبيرمتر على التسلسل وفولطمتر على التفرع عبر المصباح، ثم أدخل قراءتي الشدة والتوتر.',
    formatGoal: (p) => `استخدم مولد (${p.V} V) ومصباح (${p.Vl} V) مع أمبيرمتر على التسلسل وفولطمتر عبر المصباح، ثم سجّل القراءتين.`,
    lesson: 'لقياس U وI في الوقت نفسه يُوصل الأمبيرمتر على التسلسل ويُوصل الفولطمتر على التفرع عبر العنصر.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, ammeter: 1, voltmeter: 1 },
    params: (seed) => ({
      V: pick(seed, [3, 4.5, 6]),
      Vl: pick(seed + 11, [6, 12]),
    }),
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 700, y: 250, r: 0, V: p.Vl },
      ],
      wires: [],
    }),
    rules: [
      { id: 'am-ser', label: 'الأمبيرمتر على التسلسل مع المصباح', test: ammetersInSeriesWithLamps },
      { id: 'vm-par', label: 'الفولطمتر على التفرع عبر المصباح', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'closed', label: 'الدارة مغلقة وتقرأ قيماً حقيقية', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    questions: [
      {
        id: 'q-i',
        label: 'شدة التيار I',
        unit: 'mA',
        expected: (ctx) => {
          const a = ofType(ctx.comps, 'ammeter')[0];
          const r = a ? ctx.sim.results[a.id] : undefined;
          return r ? Math.abs(r.i) * 1000 : null;
        },
        relTol: 0.05,
        absTol: 4,
      },
      {
        id: 'q-u',
        label: 'التوتر U بين طرفي المصباح',
        unit: 'V',
        expected: (ctx) => {
          const v = ofType(ctx.comps, 'voltmeter')[0];
          const r = v ? ctx.sim.results[v.id] : undefined;
          return r ? Math.abs(r.dv) : null;
        },
        relTol: 0.05,
        absTol: 0.08,
      },
    ],
    hints: [
      'تذكّر قاعدة الجهازين: الأمبيرمتر يقطع الحلقة ليدخل فيها، والفولطمتر يلتف حول المصباح.',
      'بعد إغلاق القاطعة اقرأ القيمتين المعروضتين فوق الأمبيرمتر والفولطمتر وأدخلهما بدقة.',
      'المولد ← القاطعة ← الأمبيرمتر ← المصباح ← المولد، والفولطمتر بمربطي المصباح.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 4.5 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 725, y: 250, r: 0, V: 6 },
        { id: 'c5', t: 'voltmeter', x: 725, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c4.0' },
        { a: 'c5.1', b: 'c4.1' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 700, y: 250, r: 0, V: p.Vl },
        { id: 'c4', t: 'ammeter', x: 525, y: 250, r: 0 },
        { id: 'c5', t: 'voltmeter', x: 700, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c3.0' },
        { a: 'c5.1', b: 'c3.1' },
      ],
    }),
  },
  {
    id: '2am-4',
    grade: '2AM',
    level: 3,
    skill: 'series_current',
    title: 'شدة التيار في الربط على التسلسل',
    goal: 'ركّب مصباحين على التسلسل مع أمبيرمترين في موضعين مختلفين من الحلقة وسجّل قراءتيهما.',
    lesson: 'شدة التيار متساوية في كل نقطة من نقاط الدارة الموصولة على التسلسل (I₁ = I₂).',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp', 'ammeter'],
    max: { battery: 1, switch: 1, lamp: 2, ammeter: 2 },
    params: (seed) => ({ V: pick(seed, [6, 9, 12]) }),
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 350, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 525, y: 250, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 725, y: 250, r: 0, V: 6 },
      ],
      wires: [],
    }),
    rules: [
      { id: 'two-am', label: 'وجود أمبيرمترين في موضعين مختلفين', test: (ctx) => countOf(ctx.comps, 'ammeter') === 2 && ofType(ctx.comps, 'ammeter').every((a) => !ctx.topo.ammeterInParallel(a.id)) },
      { id: 'all-series', label: 'المصباحان والأمبيرمتران في حلقة تسلسل واحدة', test: (ctx) => lampsInSeries(ctx) && ammetersInSeriesWithLamps(ctx) },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    questions: [
      {
        id: 'q-i1',
        label: 'قراءة الأمبيرمتر الأول I₁',
        unit: 'mA',
        expected: (ctx) => {
          const a = ofType(ctx.comps, 'ammeter')[0];
          const r = a ? ctx.sim.results[a.id] : undefined;
          return r ? Math.abs(r.i) * 1000 : null;
        },
        relTol: 0.05,
        absTol: 4,
      },
      {
        id: 'q-i2',
        label: 'قراءة الأمبيرمتر الثاني I₂',
        unit: 'mA',
        expected: (ctx) => {
          const a = ofType(ctx.comps, 'ammeter')[1];
          const r = a ? ctx.sim.results[a.id] : undefined;
          return r ? Math.abs(r.i) * 1000 : null;
        },
        relTol: 0.05,
        absTol: 4,
      },
    ],
    hints: [
      'في التسلسل كل الأجهزة على الحلقة الواحدة يمرّ فيها التيار نفسه.',
      'ضع أمبيرمتراً قبل المصباح الأول مثلاً والآخر بين المصباحين أو بعدهما.',
      'لاحظ أن القيمتين متساويتان لأن لا تفرّع للتيار في الحلقة الواحدة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 600, y: 250, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 875, y: 250, r: 0, V: 6 },
        { id: 'c5', t: 'ammeter', x: 475, y: 250, r: 0 },
        { id: 'c6', t: 'ammeter', x: 750, y: 250, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c6.0' },
        { a: 'c6.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 600, y: 250, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 875, y: 250, r: 0, V: 6 },
        { id: 'c5', t: 'ammeter', x: 475, y: 250, r: 0 },
        { id: 'c6', t: 'ammeter', x: 750, y: 250, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c6.0' },
        { a: 'c6.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '2am-5',
    grade: '2AM',
    level: 4,
    skill: 'parallel_current',
    title: 'شدة التيار في الربط على التفرع',
    goal: 'ركّب مصباحين على التفرع مع أمبيرمتر في الفرع الرئيسي وآخر في فرع أحد المصباحين، وسجّل القراءتين.',
    lesson: 'في الربط على التفرع تساوي الشدة الرئيسية مجموع شدتي تيار الفروع (قانون العقد: I = I₁ + I₂).',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'lamp', 'ammeter'],
    max: { battery: 1, switch: 1, lamp: 2, ammeter: 2 },
    params: (seed) => {
      const pair = pick(seed, [
        [4.5, 6],
        [6, 12],
        [9, 12],
      ] as const);
      return { V: pair[0], Vl: pair[1] };
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 675, y: 200, r: 0, V: p.Vl },
        { id: 'c4', t: 'lamp', x: 675, y: 400, r: 0, V: p.Vl },
      ],
      wires: [],
    }),
    rules: [
      { id: 'two-am', label: 'وجود أمبيرمترين', test: (ctx) => countOf(ctx.comps, 'ammeter') === 2 },
      {
        id: 'am-main-and-branch',
        label: 'أمبيرمتر في الفرع الرئيسي وآخر في فرع مصباح متفرع',
        test: (ctx) => {
          const ams = ofType(ctx.comps, 'ammeter');
          const lampBranches = ctx.topo.parallelBranchesOfType('lamp');
          if (ams.length !== 2 || lampBranches.length < 2) return false;
          const mainAm = ams.find((a) => ctx.topo.inMainBranch(a.id));
          const brAm = ams.find((a) => !ctx.topo.inMainBranch(a.id) && lampBranches.some((b) => b.comps.some((c) => c.id === a.id)));
          return !!mainAm && !!brAm && lampBranches[0].endpoints !== null && lampBranches[1].endpoints !== null &&
            lampBranches[0].endpoints[0] === lampBranches[1].endpoints[0] && lampBranches[0].endpoints[1] === lampBranches[1].endpoints[1];
        },
      },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    questions: [
      {
        id: 'q-imain',
        label: 'الشدة الرئيسية I (الفرع الرئيسي)',
        unit: 'mA',
        expected: (ctx) => {
          const a = ofType(ctx.comps, 'ammeter').find((k) => ctx.topo.inMainBranch(k.id));
          const r = a ? ctx.sim.results[a.id] : undefined;
          return r ? Math.abs(r.i) * 1000 : null;
        },
        relTol: 0.05,
        absTol: 4,
      },
      {
        id: 'q-ibr',
        label: 'شدة الفرع I₁',
        unit: 'mA',
        expected: (ctx) => {
          const a = ofType(ctx.comps, 'ammeter').find((k) => !ctx.topo.inMainBranch(k.id));
          const r = a ? ctx.sim.results[a.id] : undefined;
          return r ? Math.abs(r.i) * 1000 : null;
        },
        relTol: 0.05,
        absTol: 4,
      },
    ],
    hints: [
      'الفرع الرئيسي هو الذي يمرّ فيه المولد وتيار الدارة الكامل قبل نقطة التفرّع.',
      'ضع أمبيرمتراً بين القاطعة وعقدة التفرّع، والأمبيرمتر الثاني داخل مسار أحد المصباحين فقط.',
      'تأكّد من أن المصباحين في فرعين متوازيين بين العقدتين نفسيهما ثم أغلق القاطعة وسجل الشدتين.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: 4.5 },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 700, y: 200, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 700, y: 400, r: 0, V: 6 },
        { id: 'c5', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c6', t: 'ammeter', x: 550, y: 200, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c6.0' },
        { a: 'c6.1', b: 'c3.0' },
        { a: 'c5.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 700, y: 200, r: 0, V: p.Vl },
        { id: 'c4', t: 'lamp', x: 700, y: 400, r: 0, V: p.Vl },
        { id: 'c5', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c6', t: 'ammeter', x: 550, y: 200, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c6.0' },
        { a: 'c6.1', b: 'c3.0' },
        { a: 'c5.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '2am-6',
    grade: '2AM',
    level: 5,
    skill: 'series_voltage',
    title: 'التوتر في الربط على التسلسل',
    goal: 'ركّب مصباحين على التسلسل، وضع فولطمتراً عبر كل مصباح وفولطمتراً ثالثاً عبر مجموعة المصباحين.',
    lesson: 'في الربط على التسلسل يتجزأ التوتر الكلي على العناصر (U = U₁ + U₂).',
    guidance: 'open',
    maxHint: 2,
    palette: ['battery', 'switch', 'lamp', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 2, voltmeter: 3 },
    rules: [
      { id: 'series', label: 'المصباحان على التسلسل', test: lampsInSeries },
      {
        id: 'three-vms',
        label: 'فولطمتر عبر كل مصباح وثالث عبر المجموعة',
        test: (ctx) => {
          const vs = ofType(ctx.comps, 'voltmeter');
          const ls = ofType(ctx.comps, 'lamp');
          if (vs.length !== 3 || ls.length !== 2) return false;
          const vL0 = vs.some((v) => ctx.topo.voltmeterAcrossComp(v.id, ls[0].id));
          const vL1 = vs.some((v) => ctx.topo.voltmeterAcrossComp(v.id, ls[1].id));
          const vBoth = vs.some((v) => ctx.topo.voltmeterAcrossGroup(v.id, [ls[0].id, ls[1].id]));
          return vL0 && vL1 && vBoth;
        },
      },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'اربط المولد والقاطعة والمصباحين في حلقة واحدة، ثم أضف الفولطمترات الثلاثة على التفرع.',
      'فولطمتر بين طرفي L1، وفولطمتر بين طرفي L2، والثالث من أول L1 إلى آخر L2.',
      'تأكد من توصيل الفولطمتر الثالث بالطرف الحرّ للمصباح الأول والطرف الأخير للمصباح الثاني.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 350, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 525, y: 250, r: 0, V: 4.5 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 4.5 },
        { id: 'c5', t: 'voltmeter', x: 525, y: 375, r: 0 },
        { id: 'c6', t: 'voltmeter', x: 750, y: 375, r: 0 },
        { id: 'c7', t: 'voltmeter', x: 650, y: 125, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c3.0' },
        { a: 'c5.1', b: 'c3.1' },
        { a: 'c6.0', b: 'c4.0' },
        { a: 'c6.1', b: 'c4.1' },
        { a: 'c7.0', b: 'c3.0' },
        { a: 'c7.1', b: 'c4.1' },
      ],
    },
  },

  // ---------- 3AM ----------
  {
    id: '3am-1',
    grade: '3AM',
    level: 1,
    skill: 'ohm_law',
    title: 'قانون أوم: قِس U وI واحسب R',
    goal: 'وصّل أمبيرمتراً على التسلسل وفولطمتراً على التفرع عبر المقاومة، ثم احسب قيمة المقاومة R = U / I.',
    lesson: 'ينص قانون أوم على أن التوتر بين طرفي ناقل أومي يساوي جداء مقاومته في شدة التيار (U = R · I).',
    guidance: 'steps',
    steps: [
      'أوصل الأمبيرمتر على التسلسل في الحلقة والفولطمتر عبر طرفي المقاومة.',
      'أغلق القاطعة واقرأ التوتر U (بالفولت) والشدة I (حوّلها للأمبير بالقسمة على 1000).',
      'احسب المقاومة R = U / I وأدخل الناتج بالأوم (Ω).',
    ],
    palette: ['battery', 'switch', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, resistor: 1, ammeter: 1, voltmeter: 1 },
    params: (seed) => {
      const pair = pick(seed, [
        [4.5, 22],
        [6, 47],
        [9, 100],
        [12, 220],
      ] as const);
      return { V: pair[0], R: pair[1] };
    },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'resistor', x: 700, y: 250, r: 0, R: 100 },
      ],
      wires: [],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'resistor', x: 700, y: 250, r: 0, R: p.R },
      ],
      wires: [],
    }),
    rules: [
      { id: 'am-ser', label: 'أمبيرمتر على التسلسل مع المقاومة', test: (ctx) => ofType(ctx.comps, 'ammeter').length === 1 && ofType(ctx.comps, 'resistor').some((r) => ctx.topo.inSeries(ofType(ctx.comps, 'ammeter')[0].id, r.id)) },
      { id: 'vm-res', label: 'فولطمتر على التفرع عبر المقاومة', test: (ctx) => voltmeterAcrossAny(ctx, 'resistor') },
      { id: 'closed', label: 'الدارة مغلقة ويمرّ تيار', test: anyClosed },
    ],
    questions: [
      {
        id: 'q-r',
        label: 'قيمة المقاومة المحسوبة R = U / I',
        unit: 'Ω',
        expected: (ctx) => {
          const res = ofType(ctx.comps, 'resistor')[0];
          const r = res ? ctx.sim.results[res.id] : undefined;
          if (!r || Math.abs(r.i) < 1e-6) return null;
          return Math.abs(r.dv / r.i);
        },
        relTol: 0.05,
        absTol: 1,
      },
    ],
    hints: [
      'الأمبيرمتر على التسلسل مع المقاومة، والفولطمتر على التفرع بين طرفيها.',
      'قس التوتر U والشدة I، ثم اقسم U على I بالأمبير (مثلاً 90 mA = 0.09 A).',
      'المولد ← القاطعة ← الأمبيرمتر ← المقاومة ← المولد، والفولطمتر عبر المقاومة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 700, y: 250, r: 0, R: 100 },
        { id: 'c4', t: 'ammeter', x: 525, y: 250, r: 0 },
        { id: 'c5', t: 'voltmeter', x: 700, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c3.0' },
        { a: 'c5.1', b: 'c3.1' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 700, y: 250, r: 0, R: p.R },
        { id: 'c4', t: 'ammeter', x: 525, y: 250, r: 0 },
        { id: 'c5', t: 'voltmeter', x: 700, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c3.0' },
        { a: 'c5.1', b: 'c3.1' },
      ],
    }),
  },
  {
    id: '3am-2',
    grade: '3AM',
    level: 2,
    skill: 'pick_resistor',
    title: 'اختر R لتحصل على شدة محددة',
    goal: 'اضبط قيمة المقاومة لتحصل على شدة التيار المطلوبة.',
    formatGoal: (p) => `مع مولد (${p.V} V)، اختر قيمة المقاومة R في اللوحة اليمنى لتحصل على شدة تيار قدرها ${Math.round((p.V / p.R) * 1000)} mA.`,
    lesson: 'تسمح المقاومة بالتحكم في شدة التيار الكهربائي: كلما كبرت قيمة R نقصت الشدة I = U / R.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'resistor', 'ammeter'],
    max: { battery: 1, switch: 1, resistor: 1, ammeter: 1 },
    params: (seed) => {
      const pair = pick(seed, [
        [6, 100],
        [9, 100],
        [12, 100],
        [6, 47],
        [9, 47],
        [12, 220],
      ] as const);
      return { V: pair[0], R: pair[1] };
    },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: 10 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: p.R === 100 ? 10 : 100 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    }),
    rules: [
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
      {
        id: 'target-i',
        label: 'شدة التيار مطابقة للمطلوب',
        test: (ctx) => {
          const targetI = (ctx.params.V ?? 9) / (ctx.params.R ?? 100);
          return Math.abs(ctx.sim.mainI - targetI) <= Math.max(0.002, targetI * 0.05 * ctx.toleranceScale);
        },
      },
    ],
    hints: [
      'استعمل قانون أوم R = U / I لحساب القيمة المناسبة قبل اختيارها من القائمة.',
      'انقر على المقاومة في اللوحة لتظهر قائمة القيم في لوحة الخصائص، ثم أغلق القاطعة.',
      'اقسم توتر المولد بالفولت على الشدة المطلوبة بالأمبير لاختيار قيمة المقاومة المطابقة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: 100 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: p.R },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '3am-3',
    grade: '3AM',
    level: 3,
    skill: 'voltage_match',
    title: 'توافق توتر المولد مع المصباح',
    goal: 'اضبط توتر المولد في اللوحة اليمنى ليتوافق مع الدلالة الاسمية للمصباح دون إتلاف أو ضعف.',
    formatGoal: (p) => `المصباح دلالته الاسمية (${p.Vl} V)؛ اضبط توتر المولد ليتوهج بتألق عادي وسليم.`,
    lesson: 'يتألق المصباح بتألق عادي عندما يساوي التوتر المطبق بين طرفيه دلالته الاسمية.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 1 },
    params: (seed) => {
      const vl = pick(seed, [3, 4.5, 6]);
      return { Vl: vl, wrongV: vl === 6 ? 12 : 1.5 };
    },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 12 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: p.wrongV },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: p.Vl },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    }),
    rules: [
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
      { id: 'no-over', label: 'عدم تجاوز التوتر المسموح', test: (ctx) => ctx.sim.overvolt.length === 0 },
      { id: 'normal-glow', label: 'المصباح يتألق بتألق عادي (±10%)', test: allLampsNormal },
    ],
    hints: [
      'قارن دلالة المصباح المكتوبة عليه بتوتر المولد الحالي.',
      'حدّد المولد في اللوحة وغيّر توتره من قائمة «توتر المولد (V)».',
      'اجعل توتر المولد مساوياً لدلالة المصباح الاسمية.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 250, y: 250, r: 0, V: p.Vl },
        { id: 'c2', t: 'switch', x: 450, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: p.Vl },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '3am-4',
    grade: '3AM',
    level: 4,
    skill: 'protection_resistor',
    title: 'مقاومة حماية على التسلسل مع المصباح',
    goal: 'مع مولد (12 V) ومصباح، أضف مقاومة على التسلسل لحماية المصباح ليضيء بتألق عادي دون تلف.',
    formatGoal: (p) => `مع مولد (${p.Vbat} V) ومصباح (${p.Vl} V)، أضف مقاومة حماية على التسلسل حتى يتألق المصباح بتألق عادي دون إتلاف.`,
    lesson: 'تُركّب مقاومة حماية على التسلسل لتقليل التوتر المطبّق على المصباح ومنع تلفه عندما يكون توتر المولد أكبر من دلالته.',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'lamp', 'resistor'],
    max: { battery: 1, switch: 1, lamp: 1, resistor: 1 },
    params: (seed) => ({ Vbat: 12, Vl: pick(seed, [4.5, 6]), Rprot: 10 }),
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 12 },
        { id: 'c2', t: 'switch', x: 400, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 650, y: 250, r: 0, V: 6 },
      ],
      wires: [],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.Vbat },
        { id: 'c2', t: 'switch', x: 400, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 750, y: 250, r: 0, V: p.Vl },
      ],
      wires: [],
    }),
    rules: [
      { id: 'has-res', label: 'وجود مقاومة على التسلسل مع المصباح', test: (ctx) => ofType(ctx.comps, 'resistor').some((r) => ofType(ctx.comps, 'lamp').some((l) => ctx.topo.inSeries(r.id, l.id))) },
      { id: 'no-over', label: 'المصباح محمي من التوتر الزائد', test: (ctx) => ctx.sim.overvolt.length === 0 },
      { id: 'normal-glow', label: 'تألق عادي وسليم للمصباح', test: (ctx) => anyClosed(ctx) && allLampsNormal(ctx) },
    ],
    hints: [
      'المولد 12 V أقوى من المصباح؛ نحتاج لخفض جزء من التوتر بمقاومة على التسلسل.',
      'أضف مقاومة في الحلقة نفسها واضبط قيمتها (جرّب 10 Ω) حتى يصبح توتر المصباح قريباً من دلالته.',
      'المولد (12 V) ← القاطعة ← مقاومة (10 Ω) ← المصباح ← المولد.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 12 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 575, y: 250, r: 0, R: 10 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.Vbat },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 750, y: 250, r: 0, V: p.Vl },
        { id: 'c4', t: 'resistor', x: 575, y: 250, r: 0, R: p.Rprot },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '3am-5',
    grade: '3AM',
    level: 4,
    skill: 'resistors_combo',
    title: 'مقاومتان على التسلسل ثم على التفرع',
    goal: 'ابدأ من تركيب المقاومتين على التسلسل، ثم أعد توصيلهما على التفرع مع أمبيرمتر في الفرع الرئيسي واحسب المقاومة المكافئة.',
    lesson: 'تُجمع المقاومات على التسلسل (R = R₁ + R₂)، بينما تنقص المقاومة المكافئة على التفرع فتزداد الشدة الكلية.',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'resistor', 'ammeter'],
    max: { battery: 1, switch: 1, resistor: 2, ammeter: 1 },
    params: (seed) => ({ V: pick(seed, [4.5, 6, 9]), R: 100 }),
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c4', t: 'resistor', x: 650, y: 200, r: 0, R: 100 },
        { id: 'c5', t: 'resistor', x: 650, y: 400, r: 0, R: 100 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    },
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c4', t: 'resistor', x: 650, y: 200, r: 0, R: p.R },
        { id: 'c5', t: 'resistor', x: 650, y: 400, r: 0, R: p.R },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    }),
    rules: [
      {
        id: 'par-res',
        label: 'المقاومتان على التفرع',
        test: (ctx) => {
          const rs = ofType(ctx.comps, 'resistor');
          return rs.length === 2 && ctx.topo.inParallel(rs[0].id, rs[1].id);
        },
      },
      {
        id: 'am-main',
        label: 'الأمبيرمتر في الفرع الرئيسي',
        test: (ctx) => ofType(ctx.comps, 'ammeter').some((a) => ctx.topo.inMainBranch(a.id)),
      },
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
    ],
    questions: [
      {
        id: 'q-req',
        label: 'المقاومة المكافئة R_eq = U / I',
        unit: 'Ω',
        expected: (ctx) => {
          const bat = ofType(ctx.comps, 'battery')[0];
          if (!bat || ctx.sim.mainI < 1e-6) return null;
          return (bat.V ?? 6) / ctx.sim.mainI;
        },
        relTol: 0.05,
        absTol: 1,
      },
    ],
    hints: [
      'أزل السلك الواصل بين المقاومتين المتتاليتين واجعل لكل مقاومة مساراً موازياً بين العقدتين نفسيهما.',
      'بعد التوصيل على التفرع بمقاومتين 100 Ω تصبح المقاومة المكافئة النصف (50 Ω).',
      'صِل طرفي المقاومتين اليسرى بمخرج الأمبيرمتر، وطرفيهما اليمنى بالقطب السالب للمولد.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c4', t: 'resistor', x: 650, y: 200, r: 0, R: 100 },
        { id: 'c5', t: 'resistor', x: 650, y: 400, r: 0, R: 100 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c5.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 475, y: 300, r: 0 },
        { id: 'c4', t: 'resistor', x: 650, y: 200, r: 0, R: p.R },
        { id: 'c5', t: 'resistor', x: 650, y: 400, r: 0, R: p.R },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c5.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    }),
  },
  {
    id: '3am-6',
    grade: '3AM',
    level: 5,
    skill: 'mixed_3am',
    title: 'دارة مختلطة مع قياسات',
    goal: 'ركّب دارة مختلطة بمقاومة في الفرع الرئيسي مع مصباحين على التفرع، وأضف أمبيرمتراً رئيسياً وفولطمتراً عبر أحد المصباحين وسجّل القراءتين.',
    lesson: 'الدارة المختلطة تجمع بين الربط على التسلسل في الفرع الرئيسي والربط على التفرع في بقية الفروع.',
    guidance: 'open',
    maxHint: 2,
    palette: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 2, resistor: 1, ammeter: 1, voltmeter: 1 },
    params: (seed) => ({ V: pick(seed, [6, 9, 12]), R: pick(seed + 7, [47, 100]) }),
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 150, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 300, y: 300, r: 0, on: false },
        { id: 'c3', t: 'resistor', x: 450, y: 300, r: 0, R: p.R },
      ],
      wires: [],
    }),
    rules: [
      { id: 'par-lamps', label: 'مصباحان على التفرع', test: lampsInDirectParallel },
      {
        id: 'main-res-am',
        label: 'مقاومة وأمبيرمتر في الفرع الرئيسي',
        test: (ctx) => ofType(ctx.comps, 'resistor').some((r) => ctx.topo.inMainBranch(r.id)) && ofType(ctx.comps, 'ammeter').some((a) => ctx.topo.inMainBranch(a.id)),
      },
      { id: 'vm-lamp', label: 'فولطمتر عبر أحد المصباحين', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    questions: [
      {
        id: 'q-im',
        label: 'الشدة الرئيسية I',
        unit: 'mA',
        expected: (ctx) => ctx.sim.mainI * 1000,
        relTol: 0.05,
        absTol: 4,
      },
      {
        id: 'q-up',
        label: 'التوتر U عبر مجموعة التفرع',
        unit: 'V',
        expected: (ctx) => {
          const v = ofType(ctx.comps, 'voltmeter')[0];
          const r = v ? ctx.sim.results[v.id] : undefined;
          return r ? Math.abs(r.dv) : null;
        },
        relTol: 0.05,
        absTol: 0.08,
      },
    ],
    hints: [
      'ضع المقاومة والأمبيرمتر والقاطعة على التسلسل مع المولد، ثم فرّع المصباحين.',
      'صِل الفولطمتر بمربطي أحد المصباحين (وهما نفسهما مربطا التفرع).',
      'بعد إغلاق القاطعة اقرأ الشدة والتوتر وسجلهما.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 150, y: 300, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 300, y: 300, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 450, y: 300, r: 0, R: 47 },
        { id: 'c4', t: 'ammeter', x: 600, y: 300, r: 0 },
        { id: 'c5', t: 'lamp', x: 775, y: 200, r: 0, V: 6 },
        { id: 'c6', t: 'lamp', x: 775, y: 400, r: 0, V: 6 },
        { id: 'c7', t: 'voltmeter', x: 925, y: 200, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c4.1', b: 'c6.0' },
        { a: 'c5.1', b: 'c1.0' },
        { a: 'c6.1', b: 'c1.0' },
        { a: 'c7.0', b: 'c5.0' },
        { a: 'c7.1', b: 'c5.1' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 150, y: 300, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 300, y: 300, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 450, y: 300, r: 0, R: p.R },
        { id: 'c4', t: 'ammeter', x: 600, y: 300, r: 0 },
        { id: 'c5', t: 'lamp', x: 775, y: 200, r: 0, V: 6 },
        { id: 'c6', t: 'lamp', x: 775, y: 400, r: 0, V: 6 },
        { id: 'c7', t: 'voltmeter', x: 925, y: 200, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c4.1', b: 'c6.0' },
        { a: 'c5.1', b: 'c1.0' },
        { a: 'c6.1', b: 'c1.0' },
        { a: 'c7.0', b: 'c5.0' },
        { a: 'c7.1', b: 'c5.1' },
      ],
    }),
  },

  // ---------- 4AM ----------
  {
    id: '4am-1',
    grade: '4AM',
    level: 1,
    skill: 'fault_diagnosis',
    title: 'تشخيص دارة بعطلين',
    goal: 'الدارة تحتوي على عطلين (فولطمتر موصول على التسلسل + قاطعة مفتوحة أو سلك قِصر). أصلح العطلين حتى يضيء المصباح وتظهر قراءة موجبة.',
    lesson: 'تشخيص الأعطال يعتمد على فحص موضع كل مقياس (الفولطمتر على التفرع، الأمبيرمتر على التسلسل) ثم إغلاق الحلقة دون قِصر.',
    guidance: 'steps',
    steps: [
      'أخرج الفولطمتر من الحلقة الرئيسية ووصّله على التفرع عبر المصباح.',
      'أغلق القاطعة وتأكد من زوال أي سلك قِصر.',
      'إذا ظهرت إشارة سالبة في الفولطمتر اقلبه 180°.',
    ],
    palette: ['battery', 'switch', 'lamp', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, voltmeter: 1 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'voltmeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    rules: [
      { id: 'vm-par', label: 'الفولطمتر على التفرع عبر المصباح', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'no-rev', label: 'القطبية موجبة وصحيحة', test: (ctx) => ctx.sim.reversed.length === 0 },
      { id: 'closed', label: 'الدارة مغلقة والمصباح يتألق بتألق عادي', test: (ctx) => anyClosed(ctx) && allLampsNormal(ctx) },
    ],
    hints: [
      'الفولطمتر الموصول على التسلسل يقطع مرور التيار لأن مقاومته كبيرة جداً.',
      'احذف الأسلاك المتصلة بالفولطمتر، وصل القاطعة بالمصباح مباشرة، ثم وصل الفولطمتر عبر المصباح.',
      'تأكّد من إغلاق القاطعة وتدوير الفولطمتر 180° إذا كانت قراءته سالبة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'voltmeter', x: 750, y: 400, r: 0 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c3.0', b: 'c4.0' },
        { a: 'c3.1', b: 'c4.1' },
      ],
    },
  },
  {
    id: '4am-2',
    grade: '4AM',
    level: 2,
    skill: 'mixed_calc',
    title: 'حساب التوتر من قانون أوم U = R·I',
    goal: 'ركّب مقاومة ومصباحاً على التسلسل مع أمبيرمتر في الحلقة وفولطمتر عبر المقاومة، ثم احسب/تحقق من توتر المقاومة U = R·I.',
    formatGoal: (p) => `ركّب مقاومة (${p.R} Ω) ومصباح (${p.Vl} V) على التسلسل مع مولد (${p.V} V) وأمبيرمتر وفولطمتر عبر المقاومة، ثم أدخل U = R·I.`,
    lesson: 'يتوزع توتر المولد بين المقاومة والمصباح على التسلسل، ويمكن حساب U_R بضرب R في I.',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, resistor: 1, ammeter: 1, voltmeter: 1 },
    params: (seed) => ({
      V: pick(seed, [6, 9, 12]),
      R: pick(seed + 5, [47, 100]),
      Vl: 6,
    }),
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: false },
        { id: 'c3', t: 'resistor', x: 600, y: 250, r: 0, R: p.R },
        { id: 'c4', t: 'lamp', x: 800, y: 250, r: 0, V: p.Vl },
      ],
      wires: [],
    }),
    rules: [
      { id: 'ser', label: 'المقاومة والمصباح والأمبيرمتر على التسلسل', test: (ctx) => ofType(ctx.comps, 'resistor').some((r) => ofType(ctx.comps, 'lamp').some((l) => ctx.topo.inSeries(r.id, l.id))) && ammetersInSeriesWithLamps(ctx) },
      { id: 'vm-r', label: 'الفولطمتر عبر المقاومة', test: (ctx) => voltmeterAcrossAny(ctx, 'resistor') },
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
    ],
    questions: [
      {
        id: 'q-ur',
        label: 'توتر المقاومة U_R = R · I',
        unit: 'V',
        expected: (ctx) => {
          const res = ofType(ctx.comps, 'resistor')[0];
          const r = res ? ctx.sim.results[res.id] : undefined;
          return r ? Math.abs(r.dv) : null;
        },
        relTol: 0.05,
        absTol: 0.08,
      },
    ],
    hints: [
      'أوصل المولد والقاطعة والأمبيرمتر والمقاومة والمصباح في حلقة واحدة، والفولطمتر عبر المقاومة.',
      'اضرب قيمة R بالأوم في قراءة الأمبيرمتر بالأمبير (I_mA / 1000) وقارن بقراءة الفولطمتر.',
      'أغلق القاطعة وأدخل قيمة التوتر بين طرفي المقاومة بالفولت.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 625, y: 250, r: 0, R: 47 },
        { id: 'c4', t: 'lamp', x: 825, y: 250, r: 0, V: 6 },
        { id: 'c5', t: 'ammeter', x: 475, y: 250, r: 0 },
        { id: 'c6', t: 'voltmeter', x: 625, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c6.0', b: 'c3.0' },
        { a: 'c6.1', b: 'c3.1' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 625, y: 250, r: 0, R: p.R },
        { id: 'c4', t: 'lamp', x: 825, y: 250, r: 0, V: p.Vl },
        { id: 'c5', t: 'ammeter', x: 475, y: 250, r: 0 },
        { id: 'c6', t: 'voltmeter', x: 625, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c6.0', b: 'c3.0' },
        { a: 'c6.1', b: 'c3.1' },
      ],
    }),
  },
  {
    id: '4am-3',
    grade: '4AM',
    level: 3,
    skill: 'electric_power',
    title: 'حساب الاستطاعة الكهربائية P = U·I',
    goal: 'ركّب مصباحاً ومقاومة حماية مع أمبيرمتر على التسلسل وفولطمتر عبر المصباح، ثم احسب استطاعة المصباح P = U·I.',
    formatGoal: (p) => `باستعمال مولد (${p.V} V) ومقاومة (${p.R} Ω) على التسلسل مع مصباح (${p.Vl} V)، قِس U وI للمصباح واحسب استطاعته P = U·I.`,
    lesson: 'الاستطاعة الكهربائية المستهلكة في جهاز تساوي جداء التوتر المطبق بين طرفيه في شدة التيار المارّ فيه: P = U · I (بالواط W).',
    guidance: 'goal',
    palette: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, resistor: 1, ammeter: 1, voltmeter: 1 },
    params: (seed) => ({ V: pick(seed, [6, 9, 12]), R: pick(seed + 3, [10, 22]), Vl: 6 }),
    buildStart: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: false },
        { id: 'c3', t: 'resistor', x: 575, y: 250, r: 0, R: p.R },
        { id: 'c4', t: 'lamp', x: 775, y: 250, r: 0, V: p.Vl },
      ],
      wires: [],
    }),
    rules: [
      { id: 'am-ser', label: 'الأمبيرمتر على التسلسل مع المصباح', test: ammetersInSeriesWithLamps },
      { id: 'vm-lamp', label: 'الفولطمتر على التفرع عبر المصباح', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'closed', label: 'الدارة مغلقة والمصباح مشتعل بأمان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) && ctx.sim.overvolt.length === 0 },
    ],
    questions: [
      {
        id: 'q-p',
        label: 'استطاعة المصباح P = U · I',
        unit: 'W',
        expected: (ctx) => {
          const l = ofType(ctx.comps, 'lamp')[0];
          const r = l ? ctx.sim.results[l.id] : undefined;
          return r ? Math.abs(r.dv * r.i) : null;
        },
        relTol: 0.06,
        absTol: 0.08,
      },
    ],
    hints: [
      'احسب الاستطاعة بضرب قراءة الفولطمتر (V) في قراءة الأمبيرمتر المحوّلة للأمبير (A).',
      'تأكد من وجود المقاومة على التسلسل مع المصباح والأمبيرمتر، والفولطمتر عبر المصباح.',
      'أغلق القاطعة واقرأ U للمصباح وI للدارة، ثم أدخل P = U × I بالواط.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 600, y: 250, r: 0, R: 10 },
        { id: 'c4', t: 'lamp', x: 775, y: 250, r: 0, V: 6 },
        { id: 'c5', t: 'ammeter', x: 450, y: 250, r: 0 },
        { id: 'c6', t: 'voltmeter', x: 775, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c6.0', b: 'c4.0' },
        { a: 'c6.1', b: 'c4.1' },
      ],
    },
    buildSolution: (p) => ({
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 250, r: 0, V: p.V },
        { id: 'c2', t: 'switch', x: 325, y: 250, r: 0, on: true },
        { id: 'c3', t: 'resistor', x: 600, y: 250, r: 0, R: p.R },
        { id: 'c4', t: 'lamp', x: 775, y: 250, r: 0, V: p.Vl },
        { id: 'c5', t: 'ammeter', x: 450, y: 250, r: 0 },
        { id: 'c6', t: 'voltmeter', x: 775, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c6.0', b: 'c4.0' },
        { a: 'c6.1', b: 'c4.1' },
      ],
    }),
  },
  {
    id: '4am-4',
    grade: '4AM',
    level: 4,
    skill: 'design_current',
    title: 'تصميم دارة بشدة كلية محددة',
    goal: 'صمّم دارة مغلقة تعطي الشدة الكلية المطلوبة باستعمال مولد ومقاومة أو مقاومتين.',
    formatGoal: (p) => `صمّم دارة مغلقة بمولد (${p.V} V) تعطي شدة تيار كلية قدرها ${Math.round((p.V / p.Req) * 1000)} mA.`,
    lesson: 'تصميم دارة لتيار محدد يعتمد على اختيار المقاومة المكافئة المناسبة R_eq = U / I (مقاومة مفردة أو على التسلسل/التفرع).',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'resistor', 'ammeter'],
    max: { battery: 1, switch: 1, resistor: 2, ammeter: 1 },
    params: (seed) => {
      const cfg = pick(seed, [
        { V: 6, Req: 47, R1: 47, R2: 0 },
        { V: 9, Req: 100, R1: 100, R2: 0 },
        { V: 12, Req: 220, R1: 220, R2: 0 },
        { V: 9, Req: 50, R1: 100, R2: 100 },
      ] as const);
      return { V: cfg.V, Req: cfg.Req, R1: cfg.R1, R2: cfg.R2 };
    },
    rules: [
      { id: 'has-bat-sw', label: 'وجود مولد وقاطعة وأمبيرمتر', test: (ctx) => countOf(ctx.comps, 'battery') === 1 && countOf(ctx.comps, 'switch') === 1 && countOf(ctx.comps, 'ammeter') === 1 },
      { id: 'closed', label: 'الدارة مغلقة', test: anyClosed },
      {
        id: 'match-i',
        label: 'الشدة الكلية مطابقة للقيمة المطلوبة',
        test: (ctx) => {
          const targetI = (ctx.params.V ?? 9) / (ctx.params.Req ?? 100);
          return Math.abs(ctx.sim.mainI - targetI) <= Math.max(0.003, targetI * 0.05 * ctx.toleranceScale);
        },
      },
    ],
    hints: [
      'احسب المقاومة الكلية اللازمة أولاً: R_eq = U / I.',
      'إذا كانت R_eq = 50 Ω ولا توجد في القائمة، فتذكّر أن مقاومتين 100 Ω على التفرع تكافئان 50 Ω.',
      'ضع الأمبيرمتر في الفرع الرئيسي وأغلق القاطعة للتحقق من الشدة.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: 100 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    buildSolution: (p) =>
      p.R2 > 0
        ? {
            comps: [
              { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: p.V },
              { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
              { id: 'c3', t: 'ammeter', x: 475, y: 300, r: 0 },
              { id: 'c4', t: 'resistor', x: 675, y: 200, r: 0, R: p.R1 },
              { id: 'c5', t: 'resistor', x: 675, y: 400, r: 0, R: p.R2 },
            ],
            wires: [
              { a: 'c1.1', b: 'c2.0' },
              { a: 'c2.1', b: 'c3.0' },
              { a: 'c3.1', b: 'c4.0' },
              { a: 'c3.1', b: 'c5.0' },
              { a: 'c4.1', b: 'c1.0' },
              { a: 'c5.1', b: 'c1.0' },
            ],
          }
        : {
            comps: [
              { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: p.V },
              { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
              { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
              { id: 'c4', t: 'resistor', x: 725, y: 250, r: 0, R: p.R1 },
            ],
            wires: [
              { a: 'c1.1', b: 'c2.0' },
              { a: 'c2.1', b: 'c3.0' },
              { a: 'c3.1', b: 'c4.0' },
              { a: 'c4.1', b: 'c1.0' },
            ],
          },
  },
  {
    id: '4am-5',
    grade: '4AM',
    level: 4,
    skill: 'three_lamps_mixed',
    title: 'ثلاثة مصابيح مختلطة بين تسلسل وتفرع',
    goal: 'ركّب ثلاثة مصابيح بحيث يكون مصباحان على التفرع ومجموعتهما على التسلسل مع المصباح الثالث، وتضيء جميعها.',
    lesson: 'يمرّ في المصباح الموصول في الفرع الرئيسي مجموع تيارَي المصباحين المتفرعين، فيكون أشدّ إضاءة عادة.',
    guidance: 'goal+limits',
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 3 },
    rules: [
      { id: 'three-lamps', label: 'وجود ثلاثة مصابيح', test: (ctx) => countOf(ctx.comps, 'lamp') === 3 },
      {
        id: 'mixed-3-lamps',
        label: 'مصباحان على التفرع والمصباح الثالث في الفرع الرئيسي',
        test: (ctx) => {
          const ls = ofType(ctx.comps, 'lamp');
          if (ls.length !== 3) return false;
          const parPairs: [Comp, Comp][] = [];
          for (let i = 0; i < ls.length; i++) {
            for (let j = i + 1; j < ls.length; j++) {
              if (ctx.topo.inParallel(ls[i].id, ls[j].id)) parPairs.push([ls[i], ls[j]]);
            }
          }
          if (parPairs.length !== 1) return false;
          const [pA, pB] = parPairs[0];
          const third = ls.find((l) => l.id !== pA.id && l.id !== pB.id);
          return !!third && ctx.topo.inMainBranch(third.id) && !ctx.topo.inMainBranch(pA.id);
        },
      },
      { id: 'closed', label: 'الدارة مغلقة والمصابيح الثلاثة مشتعلة', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'ضع مصباحاً واحداً مباشرة بعد القاطعة في الفرع الرئيسي.',
      'بعد المصباح الثالث، فرّع السلك إلى مصباحين على التفرع يعودان معاً للقطب السالب.',
      'المولد ← القاطعة ← المصباح 1 ← (المصباح 2 // المصباح 3) ← المولد.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 175, y: 300, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 325, y: 300, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 500, y: 300, r: 0, V: 6 },
        { id: 'c4', t: 'lamp', x: 725, y: 200, r: 0, V: 6 },
        { id: 'c5', t: 'lamp', x: 725, y: 400, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c3.1', b: 'c5.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: '4am-6',
    grade: '4AM',
    level: 5,
    skill: 'final_challenge_4am',
    title: 'تحدٍّ ختامي بلا إرشادات',
    goal: 'بمولد (12 V) ومصباح (6 V)، صمّم دارة محمية بمقاومة (10 Ω) مع أمبيرمتر على التسلسل وفولطمتر عبر المصباح، وأدخل استطاعة المصباح.',
    lesson: 'يجمع التصميم المتكامل للدارة بين الحماية الكهربائية والقياس الدقيق وحساب الاستطاعة.',
    guidance: 'open',
    maxHint: 1,
    palette: ['battery', 'switch', 'lamp', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, resistor: 1, ammeter: 1, voltmeter: 1 },
    rules: [
      { id: 'res-ser', label: 'مقاومة حماية على التسلسل مع المصباح', test: (ctx) => ofType(ctx.comps, 'resistor').some((r) => ofType(ctx.comps, 'lamp').some((l) => ctx.topo.inSeries(r.id, l.id))) },
      { id: 'meters', label: 'أمبيرمتر على التسلسل وفولطمتر عبر المصباح', test: (ctx) => ammetersInSeriesWithLamps(ctx) && voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'safe', label: 'تألق عادي وسليم دون إتلاف', test: (ctx) => anyClosed(ctx) && allLampsNormal(ctx) },
    ],
    questions: [
      {
        id: 'q-pfinal',
        label: 'استطاعة المصباح P = U · I',
        unit: 'W',
        expected: (ctx) => {
          const l = ofType(ctx.comps, 'lamp')[0];
          const r = l ? ctx.sim.results[l.id] : undefined;
          return r ? Math.abs(r.dv * r.i) : null;
        },
        relTol: 0.05,
        absTol: 0.08,
      },
    ],
    hints: [
      'اربط المولد (12 V) والقاطعة والأمبيرمتر والمقاومة (10 Ω) والمصباح (6 V) في حلقة تسلسل، والفولطمتر عبر المصباح.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 150, y: 250, r: 0, V: 12 },
        { id: 'c2', t: 'switch', x: 300, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 450, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 600, y: 250, r: 0, R: 10 },
        { id: 'c5', t: 'lamp', x: 775, y: 250, r: 0, V: 6 },
        { id: 'c6', t: 'voltmeter', x: 775, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c5.0' },
        { a: 'c5.1', b: 'c1.0' },
        { a: 'c6.0', b: 'c5.0' },
        { a: 'c6.1', b: 'c5.1' },
      ],
    },
  },
];

// ---------- تمارين علاجية مبسّطة تُدرَج عند الحصول على نجمة واحدة مرتين متتاليتين ----------
const REMEDIAL_EXERCISES: Exercise[] = [
  {
    id: 'rem-1am-simple',
    grade: '1AM',
    level: 1,
    skill: 'series_lamps',
    remedialFor: '1AM',
    title: 'تمرين علاجي: إكمال حلقة مصباحين على التسلسل',
    goal: 'الدارة المبدئية ينقصها سلك أخير لإغلاق حلقة التسلسل؛ أوصله وأغلق القاطعة.',
    lesson: 'في الربط على التسلسل يتبع السلك مساراً وحيداً من مصباح إلى آخر ثم يعود للمولد.',
    guidance: 'steps',
    steps: ['أوصل القطب الحرّ للمصباح الثاني بالقطب السالب للمولد.', 'أغلق القاطعة.'],
    palette: ['battery', 'switch', 'lamp'],
    max: { battery: 1, switch: 1, lamp: 2 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'lamp', x: 575, y: 250, r: 0, V: 4.5 },
        { id: 'c4', t: 'lamp', x: 775, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
      ],
    },
    rules: [
      { id: 'series', label: 'المصباحان على التسلسل', test: lampsInSeries },
      { id: 'closed', label: 'الدارة مغلقة والمصباحان مشتعلان', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الحلقة تفتقد السلك العائد إلى القطب السالب (−) للمولد.',
      'اسحب سلكاً من الطرف الأيمن للمصباح الثاني إلى القطب الأزرق للمولد وأغلق القاطعة.',
      'أكمل الحلقة بسلك واحد بين c4 وc1.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 9 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'lamp', x: 575, y: 250, r: 0, V: 4.5 },
        { id: 'c4', t: 'lamp', x: 775, y: 250, r: 0, V: 4.5 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: 'rem-2am-meters',
    grade: '2AM',
    level: 1,
    skill: 'ammeter_series',
    remedialFor: '2AM',
    title: 'تمرين علاجي: تثبيت الأمبيرمتر على التسلسل',
    goal: 'الدارة جاهزة إلا من إدخال الأمبيرمتر في الموضع الفارغ؛ وصّله على التسلسل وأغلق القاطعة.',
    lesson: 'الأمبيرمتر يوضع في الفجوة المفتوحة على الخط الرئيسي بحيث يمرّ فيه كامل التيار.',
    guidance: 'steps',
    steps: ['صِل طرفي الأمبيرمتر بين القاطعة والمصباح.', 'أغلق القاطعة.'],
    palette: ['battery', 'switch', 'lamp', 'ammeter'],
    max: { battery: 1, switch: 1, lamp: 1, ammeter: 1 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 725, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    rules: [
      { id: 'am-ser', label: 'الأمبيرمتر على التسلسل مع المصباح', test: ammetersInSeriesWithLamps },
      { id: 'closed', label: 'الدارة مغلقة والمصباح مشتعل', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الأمبيرمتر يكمل الطريق بين القاطعة والمصباح.',
      'مدّ سلكاً من القاطعة للأمبيرمتر، وسلكاً من الأمبيرمتر للمصباح.',
      'أغلق القاطعة بعد إكمال السلكين.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 725, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
  },
  {
    id: 'rem-3am-res',
    grade: '3AM',
    level: 1,
    skill: 'ohm_law',
    remedialFor: '3AM',
    title: 'تمرين علاجي: قياس توتر وشدة مقاومة',
    goal: 'أغلق القاطعة في هذه الدارة الموصولة وأدخل قيمة المقاومة الظاهرة على الشاشة لتثبيت قانون أوم.',
    lesson: 'بقسمة التوتر بين طرفي المقاومة على شدة التيار بالأمبير نحصل دائماً على قيمة المقاومة R.',
    guidance: 'steps',
    steps: ['انقر القاطعة لإغلاق الدارة.', 'تأكد من القراءتين وأدخل R = U / I.'],
    palette: ['battery', 'switch', 'resistor', 'ammeter', 'voltmeter'],
    max: { battery: 1, switch: 1, resistor: 1, ammeter: 1, voltmeter: 1 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: false },
        { id: 'c3', t: 'ammeter', x: 525, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 700, y: 250, r: 0, R: 100 },
        { id: 'c5', t: 'voltmeter', x: 700, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c4.0' },
        { a: 'c5.1', b: 'c4.1' },
      ],
    },
    rules: [
      { id: 'closed', label: 'الدارة مغلقة ويمرّ تيار', test: anyClosed },
    ],
    questions: [
      {
        id: 'q-rrem',
        label: 'قيمة المقاومة R = U / I',
        unit: 'Ω',
        expected: (ctx) => {
          const res = ofType(ctx.comps, 'resistor')[0];
          const r = res ? ctx.sim.results[res.id] : undefined;
          return r && Math.abs(r.i) > 1e-6 ? Math.abs(r.dv / r.i) : null;
        },
        relTol: 0.08,
        absTol: 2,
      },
    ],
    hints: [
      'أغلق القاطعة فقط لتظهر قراءة التوتر والشدة.',
      '6 V مقسومة على 0.06 A تساوي 100 Ω.',
      'القاطعة مغلقة + أدخل 100.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'ammeter', x: 525, y: 250, r: 0 },
        { id: 'c4', t: 'resistor', x: 700, y: 250, r: 0, R: 100 },
        { id: 'c5', t: 'voltmeter', x: 700, y: 400, r: 0 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c5.0', b: 'c4.0' },
        { a: 'c5.1', b: 'c4.1' },
      ],
    },
  },
  {
    id: 'rem-4am-fault',
    grade: '4AM',
    level: 1,
    skill: 'fault_diagnosis',
    remedialFor: '4AM',
    title: 'تمرين علاجي: نقل الفولطمتر من التسلسل إلى التفرع',
    goal: 'انقل سلكي الفولطمتر الموصول على التسلسل ليصبح على التفرع عبر المصباح.',
    lesson: 'تذكّر دائماً: الفولطمتر يحيط بالعنصر على التفرع، ولا يدخل في مسار التيار الرئيسي.',
    guidance: 'steps',
    steps: ['اربط القاطعة بالمصباح مباشرة.', 'أوصل الفولطمتر بمربطي المصباح.'],
    palette: ['battery', 'switch', 'lamp', 'voltmeter'],
    max: { battery: 1, switch: 1, lamp: 1, voltmeter: 1 },
    start: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'voltmeter', x: 550, y: 250, r: 0 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c3.0' },
        { a: 'c3.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
      ],
    },
    rules: [
      { id: 'vm-par', label: 'الفولطمتر على التفرع عبر المصباح', test: (ctx) => voltmeterAcrossAny(ctx, 'lamp') },
      { id: 'closed', label: 'الدارة مغلقة والمصباح مشتعل', test: (ctx) => anyClosed(ctx) && allLampsLit(ctx) },
    ],
    hints: [
      'الفولطمتر حالياً يمنع مرور التيار.',
      'احذف السلكين المتصلين بالفولطمتر وصِل القاطعة بالمصباح ثم وصل الفولطمتر بطرفي المصباح.',
      'أبقِ القاطعة مغلقة بعد إعادة توصيل الفولطمتر.',
    ],
    solution: {
      comps: [
        { id: 'c1', t: 'battery', x: 200, y: 250, r: 0, V: 6 },
        { id: 'c2', t: 'switch', x: 375, y: 250, r: 0, on: true },
        { id: 'c3', t: 'voltmeter', x: 750, y: 400, r: 0 },
        { id: 'c4', t: 'lamp', x: 750, y: 250, r: 0, V: 6 },
      ],
      wires: [
        { a: 'c1.1', b: 'c2.0' },
        { a: 'c2.1', b: 'c4.0' },
        { a: 'c4.1', b: 'c1.0' },
        { a: 'c3.0', b: 'c4.0' },
        { a: 'c3.1', b: 'c4.1' },
      ],
    },
  },
];

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(
  [...CORE_EXERCISES, ...REMEDIAL_EXERCISES].map((e) => [e.id, e]),
);

export const REMEDIAL_IDS = REMEDIAL_EXERCISES.map((e) => e.id);

export function getExercise(id: string): Exercise | undefined {
  return EXERCISES[id];
}

export function resolveExercise(
  ex: Exercise,
  seed = 1,
  diffDelta: -1 | 0 | 1 = 0,
  forceOpen = false,
): ResolvedExercise {
  const resolvedParams = ex.params ? ex.params(seed) : {};
  const baseStart = ex.buildStart ? ex.buildStart(resolvedParams) : ex.start;
  const baseSolution = ex.buildSolution ? ex.buildSolution(resolvedParams) : ex.solution;
  const goal = ex.formatGoal ? ex.formatGoal(resolvedParams) : ex.goal;

  let guidance = ex.guidance;
  let toleranceScale = 1;
  let effectiveMaxHint = ex.maxHint ?? Math.min(3, ex.hints.length);
  let palette = [...ex.palette];
  const max = { ...ex.max };

  if (forceOpen) {
    guidance = 'open';
    effectiveMaxHint = 0;
  } else if (diffDelta === 1) {
    const order: Exercise['guidance'][] = ['steps', 'goal', 'goal+limits', 'open'];
    const idx = order.indexOf(guidance);
    guidance = order[Math.min(order.length - 1, idx + 1)];
    toleranceScale = 0.5;
    effectiveMaxHint = Math.max(1, effectiveMaxHint - 1);
    const allowed = GRADE_PLAN[ex.grade].allowed;
    const distractor = allowed.find((t) => !palette.includes(t));
    if (distractor) {
      palette.push(distractor);
      max[distractor] = 1;
    } else {
      const bump = palette.find((t) => t !== 'battery');
      if (bump && max[bump] !== undefined) max[bump] = (max[bump] ?? 1) + 1;
    }
  } else if (diffDelta === -1) {
    guidance = 'steps';
    toleranceScale = 1.5;
    effectiveMaxHint = Math.min(3, ex.hints.length);
  }

  return {
    ...ex,
    seed,
    resolvedParams,
    goal,
    guidance,
    palette,
    max,
    ...(baseStart ? { start: cloneCircuit(baseStart) } : {}),
    solution: cloneCircuit(baseSolution),
    toleranceScale,
    effectiveMaxHint,
  };
}

/** تقييم التمرين وإرجاع حالة النجاح، الشروط اللحظية، والتشخيص المرتّب بالأولوية */
export function evaluateExercise(
  ex: Exercise | ResolvedExercise,
  state: { comps: Comp[]; wires: Wire[] },
  sim: SimResult,
  answers: Record<string, string> = {},
): ExerciseEvaluation {
  const topo = analyzeTopology(state.comps, sim);
  const resolvedParams = 'resolvedParams' in ex ? ex.resolvedParams : ex.params ? ex.params(1) : {};
  const toleranceScale = 'toleranceScale' in ex ? ex.toleranceScale : 1;
  const ctx: EvalContext = {
    comps: state.comps,
    wires: state.wires,
    sim,
    topo,
    params: resolvedParams,
    toleranceScale,
  };

  // الشروط العامة الإلزامية في كل تمرين
  const generalRules: RuleResult[] = [
    { id: 'gen-no-short', label: 'لا يوجد قِصر كهربائي', ok: sim.status !== 'short' },
    { id: 'gen-no-loose', label: 'جميع العناصر موصولة من قطبيها', ok: sim.loose.length === 0 },
    { id: 'gen-no-dangling', label: 'لا توجد أطراف أسلاك حرة', ok: sim.dangling === 0 },
  ];

  const customRules: RuleResult[] = ex.rules.map((r) => ({
    id: r.id,
    label: r.label,
    ok: r.test(ctx),
  }));

  const answerResults: AnswerEvaluation[] = (ex.questions ?? []).map((q) => {
    const exp = q.expected(ctx);
    const raw = (answers[q.id] ?? '').trim().replace(',', '.');
    const num = raw.length ? Number(raw) : NaN;
    let ok = false;
    if (exp !== null && Number.isFinite(num)) {
      const tol = Math.max(q.absTol ?? 0.05, Math.abs(exp) * (q.relTol ?? 0.05) * toleranceScale);
      ok = Math.abs(num - exp) <= tol;
    }
    return { id: q.id, label: q.label, unit: q.unit, ok, expected: exp };
  });

  // التشخيص المرتّب بالأولوية:
  // 1) قِصر 2) أطراف غير موصولة 3) عنصر ناقص 4) قاطعة مفتوحة 5) موضع مقياس خاطئ 6) تسلسل/تفرع خاطئ
  const diagnostics: Diagnostic[] = [];

  if (sim.status === 'short') {
    const amIds = ofType(state.comps, 'ammeter').filter((a) => topo.ammeterInParallel(a.id)).map((a) => a.id);
    diagnostics.push({
      code: 'short',
      message: sim.shortAmmeter || amIds.length > 0
        ? 'الأمبيرمتر موصول على التفرع فصار قِصراً'
        : 'يوجد قِصر في الدارة الكهربائية (تيار مرتفع جداً)',
      ...(amIds.length ? { ids: amIds } : {}),
    });
  }

  if (sim.loose.length > 0 || sim.dangling > 0) {
    const names = [...new Set(sim.loose.map((id) => NAMES[state.comps.find((c) => c.id === id)?.t ?? 'wire']))];
    diagnostics.push({
      code: 'loose_or_dangling',
      message: sim.loose.length > 0
        ? `توجد أقطاب غير موصولة في: ${names.join('، ')}`
        : 'توجد أطراف أسلاك حرة (دائرة برتقالية) غير موصولة بقطب أو سلك',
      ...(sim.loose.length ? { ids: [...sim.loose] } : {}),
    });
  }

  // فحص العناصر الناقصة مقارنة بقاعدة التمرين أو قواعد العدّ
  const missingRule = customRules.find((r) => !r.ok && (r.id.startsWith('has-') || r.id.startsWith('two-') || r.id.startsWith('three-') || r.id === 'counts'));
  if (missingRule || !state.comps.some((c) => c.t === 'battery')) {
    diagnostics.push({
      code: 'missing_comp',
      message: missingRule ? `عنصر ناقص: ${missingRule.label}` : 'أضف مولداً (بطارية) لتشغيل الدارة',
    });
  }

  // قاطعة مفتوحة
  if (sim.openSwitch) {
    const openIds = ofType(state.comps, 'switch').filter((s) => !s.on).map((s) => s.id);
    diagnostics.push({
      code: 'open_switch',
      message: 'القاطعة ما زالت مفتوحة',
      ids: openIds,
    });
  }

  // موضع مقياس خاطئ (فولطمتر على التسلسل، أمبيرمتر على التفرع، أو عدم تحقق قاعدة المقياس)
  const badVmIds = ofType(state.comps, 'voltmeter').filter((v) => topo.voltmeterInSeries(v.id)).map((v) => v.id);
  const badAmIds = ofType(state.comps, 'ammeter').filter((a) => topo.ammeterInParallel(a.id)).map((a) => a.id);
  const meterRuleFailed = customRules.some((r) => !r.ok && (r.id.includes('vm') || r.id.includes('am') || r.id.includes('meter')));
  if (badVmIds.length > 0) {
    diagnostics.push({
      code: 'wrong_meter',
      message: 'الفولطمتر على التسلسل فلا يمرّ تيار',
      ids: badVmIds,
    });
  } else if (badAmIds.length > 0) {
    diagnostics.push({
      code: 'wrong_meter',
      message: 'الأمبيرمتر موصول على التفرع فصار قِصراً',
      ids: badAmIds,
    });
  } else if (meterRuleFailed) {
    diagnostics.push({
      code: 'wrong_meter',
      message: 'موضع جهاز القياس غير صحيح مقارنة بالعنصر المطلوب',
      ids: [...ofType(state.comps, 'ammeter'), ...ofType(state.comps, 'voltmeter')].map((c) => c.id),
    });
  }

  // علاقة تسلسل أو تفرع خاطئة
  const topoRuleFailed = customRules.find((r) => !r.ok && (r.id.includes('series') || r.id.includes('parallel') || r.id.includes('branches') || r.id.includes('mixed') || r.id === 'ser' || r.id === 'par-res' || r.id === 'par-lamps'));
  if (topoRuleFailed) {
    diagnostics.push({
      code: 'wrong_topology',
      message: `التركيب غير مطابق للمطلوب: ${topoRuleFailed.label}`,
    });
  }

  // خطأ في القيمة (التوتر/المقاومة/الإجابة الرقمية)
  const valRuleFailed = customRules.find((r) => !r.ok && (r.id.includes('normal') || r.id.includes('over') || r.id.includes('target') || r.id.includes('match') || r.id === 'no-rev'));
  const ansFailed = answerResults.find((a) => !a.ok);
  if (valRuleFailed || ansFailed) {
    diagnostics.push({
      code: 'wrong_value',
      message: valRuleFailed
        ? valRuleFailed.label
        : `تحقق من القيمة الرقمية المدخلة لـ (${ansFailed!.label})`,
    });
  }

  const allRules = [...generalRules, ...customRules];
  const solved = allRules.every((r) => r.ok) && answerResults.every((a) => a.ok);
  const highlightIds = Array.from(new Set(diagnostics.flatMap((d) => d.ids ?? [])));

  return {
    solved,
    rules: allRules,
    diagnostics,
    answers: answerResults,
    highlightIds,
  };
}

/** تلميح متدرج بثلاثة مستويات دون كشف الحل النهائي أبداً */
export function hintFor(ex: Exercise, evaluation: ExerciseEvaluation, level: number): string {
  const lvl = Math.max(1, Math.min(3, Math.floor(level)));
  const maxH = 'effectiveMaxHint' in ex ? (ex as ResolvedExercise).effectiveMaxHint : (ex.maxHint ?? ex.hints.length);
  const capped = Math.min(lvl, Math.max(1, maxH));

  if (capped === 1) {
    return ex.hints[0] ?? 'تحقق من المبدأ الفيزيائي المطلوب في هذا التمرين.';
  }

  if (capped === 2) {
    const firstDiag = evaluation.diagnostics[0];
    const firstFail = evaluation.rules.find((r) => !r.ok);
    const specific = ex.hints[1] ?? ex.hints[0] ?? '';
    if (firstDiag) return `${firstDiag.message}. ${specific}`.trim();
    if (firstFail) return `الشرط الناقص: «${firstFail.label}». ${specific}`.trim();
    return specific;
  }

  return ex.hints[2] ?? ex.hints[1] ?? ex.hints[0] ?? 'راجع توصيل الأقطاب وأغلق القاطعة.';
}
