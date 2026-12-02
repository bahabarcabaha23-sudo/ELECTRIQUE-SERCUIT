import { analyzeResidential, type ResAnalysisResult } from './analyzer';
import type { BuildingRiserAnalysis } from './building';
import { RESIDENTIAL_LESSONS } from './lessons';
import { evaluateResidentialSafety, type LiveAlert, type SafetyEvaluation } from './safetyRules';
import type { ResComp, ResWire } from './types';

export type ResLearningMode = 'guided' | 'practice';

export interface ResExamCriterion {
  id: string;
  label: string;
  ok: boolean;
  points: number;
  maxPoints: number;
}

export interface ResExamTaskSpec {
  id: string;
  order: number;
  title: string;
  scenario: string;
  maxPoints: number;
  standardRef: string;
  starter: {
    comps: ResComp[];
    wires: ResWire[];
  };
  referenceSolution: {
    comps: ResComp[];
    wires: ResWire[];
  };
  grade: (
    comps: ResComp[],
    wires: ResWire[],
    analysis: ResAnalysisResult,
    safety: SafetyEvaluation,
  ) => ResExamCriterion[];
}

export interface ResExamTaskSubmission {
  taskId: string;
  title: string;
  pointsEarned: number;
  maxPoints: number;
  passed: boolean;
  criteria: ResExamCriterion[];
  alerts: LiveAlert[];
  feedback: string;
}

export interface ResExamSummary {
  scoreOutOf20: number;
  maxScore: number;
  scorePct: number;
  passed: boolean;
  gradeLabel: string;
  submissions: ResExamTaskSubmission[];
  submittedCount: number;
  totalTasks: number;
}

export interface ResCompetencyReport {
  generatedAtIso: string;
  completedLessonsCount: number;
  totalLessonsCount: number;
  completedLessonTitles: string[];
  examSummary: ResExamSummary;
  riserSummary: {
    totalApartments: number;
    recommendedGaugeMm2: number;
    voltageDropPct: number;
    verdict: BuildingRiserAnalysis['verdict'];
  };
  masteredStandards: string[];
  recommendations: string[];
}

function makeCrit(id: string, label: string, ok: boolean, maxPoints: number): ResExamCriterion {
  return { id, label, ok, points: ok ? maxPoints : 0, maxPoints };
}

function cloneComps(comps: readonly ResComp[]): ResComp[] {
  return comps.map((c) => ({ ...c }));
}

function cloneWires(wires: readonly ResWire[]): ResWire[] {
  return wires.map((w) => ({
    ...w,
    a: Array.isArray(w.a) ? [w.a[0], w.a[1]] : w.a,
    b: Array.isArray(w.b) ? [w.b[0], w.b[1]] : w.b,
  }));
}

// ---------- مهمة الاختبار 1: إنارة آمنة (7 نقاط) ----------
const EX1_STARTER_COMPS: ResComp[] = [
  { id: 'ex1_sup', t: 'supply', x: 125, y: 200, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'ex1_rcd', t: 'rcd', x: 275, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'ex1_mcb', t: 'mcb', x: 450, y: 200, r: 0, on: true, ratingA: 10, label: 'Q1 (10A)', zone: 'dry' },
  { id: 'ex1_sw', t: 'switch_1way', x: 650, y: 150, r: 0, on: true, label: 'S1', zone: 'dry' },
  { id: 'ex1_lamp', t: 'lamp', x: 850, y: 200, r: 0, powerW: 60, label: 'H1', zone: 'dry' },
  { id: 'ex1_pe', t: 'pe_bar', x: 450, y: 350, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const EX1_STARTER_WIRES: ResWire[] = [
  { id: 'ew1', a: 'ex1_sup.L', b: 'ex1_rcd.L_IN', role: 'L', gauge: 6 },
  { id: 'ew2', a: 'ex1_sup.N', b: 'ex1_rcd.N_IN', role: 'N', gauge: 6 },
  { id: 'ew3', a: 'ex1_sup.PE', b: 'ex1_pe.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const EX1_SOL_WIRES: ResWire[] = [
  ...EX1_STARTER_WIRES,
  { id: 'ew4', a: 'ex1_rcd.L_OUT', b: 'ex1_mcb.L_IN', role: 'L', gauge: 4 },
  { id: 'ew5', a: 'ex1_rcd.N_OUT', b: 'ex1_mcb.N_IN', role: 'N', gauge: 4 },
  { id: 'ew6', a: 'ex1_mcb.L_OUT', b: 'ex1_sw.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'ew7', a: 'ex1_sw.L1', b: 'ex1_lamp.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'ew8', a: 'ex1_mcb.N_OUT', b: 'ex1_lamp.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'ew9', a: 'ex1_pe.PE4', b: 'ex1_lamp.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
];

// ---------- مهمة الاختبار 2: إصلاح أخطاء مأخذ المطبخ (7 نقاط) ----------
const EX2_STARTER_COMPS: ResComp[] = [
  { id: 'ex2_sup', t: 'supply', x: 100, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'ex2_rcd', t: 'rcd', x: 250, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'ex2_mcb', t: 'mcb', x: 425, y: 225, r: 0, on: true, ratingA: 10, label: 'Q_KITCH', zone: 'dry' },
  { id: 'ex2_sock', t: 'socket', x: 750, y: 225, r: 0, powerW: 2500, label: 'P_KITCH (فرن)', zone: 'wet' },
  { id: 'ex2_pe', t: 'pe_bar', x: 425, y: 375, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const EX2_STARTER_WIRES: ResWire[] = [
  { id: 'ew21', a: 'ex2_sup.L', b: 'ex2_rcd.L_IN', role: 'L', gauge: 6 },
  { id: 'ew22', a: 'ex2_sup.N', b: 'ex2_rcd.N_IN', role: 'N', gauge: 6 },
  { id: 'ew23', a: 'ex2_sup.PE', b: 'ex2_pe.PE1', role: 'PE', gauge: 6, corner: 'vh' },
  { id: 'ew24', a: 'ex2_rcd.L_OUT', b: 'ex2_mcb.L_IN', role: 'L', gauge: 4 },
  { id: 'ew25', a: 'ex2_rcd.N_OUT', b: 'ex2_mcb.N_IN', role: 'N', gauge: 4 },
  // أخطاء متعمدة: سلك 1.5mm² وبدون تأريض PE مع قاطع 10A لحمل 2500W
  { id: 'ew26', a: 'ex2_mcb.L_OUT', b: 'ex2_sock.L', role: 'L', gauge: 1.5 },
  { id: 'ew27', a: 'ex2_mcb.N_OUT', b: 'ex2_sock.N', role: 'N', gauge: 1.5 },
];

const EX2_SOL_COMPS: ResComp[] = EX2_STARTER_COMPS.map((c) =>
  c.id === 'ex2_mcb' ? { ...c, ratingA: 20 } : c,
);

const EX2_SOL_WIRES: ResWire[] = [
  { id: 'ew21', a: 'ex2_sup.L', b: 'ex2_rcd.L_IN', role: 'L', gauge: 6 },
  { id: 'ew22', a: 'ex2_sup.N', b: 'ex2_rcd.N_IN', role: 'N', gauge: 6 },
  { id: 'ew23', a: 'ex2_sup.PE', b: 'ex2_pe.PE1', role: 'PE', gauge: 6, corner: 'vh' },
  { id: 'ew24', a: 'ex2_rcd.L_OUT', b: 'ex2_mcb.L_IN', role: 'L', gauge: 4 },
  { id: 'ew25', a: 'ex2_rcd.N_OUT', b: 'ex2_mcb.N_IN', role: 'N', gauge: 4 },
  { id: 'ew26', a: 'ex2_mcb.L_OUT', b: 'ex2_sock.L', role: 'L', gauge: 2.5 },
  { id: 'ew27', a: 'ex2_mcb.N_OUT', b: 'ex2_sock.N', role: 'N', gauge: 2.5 },
  { id: 'ew28', a: 'ex2_pe.PE4', b: 'ex2_sock.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
];

// ---------- مهمة الاختبار 3: إتمام دارة الذهاب والإياب للرواق (6 نقاط) ----------
const EX3_STARTER_COMPS: ResComp[] = [
  { id: 'ex3_sup', t: 'supply', x: 100, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'ex3_rcd', t: 'rcd', x: 250, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'ex3_mcb', t: 'mcb', x: 400, y: 225, r: 0, on: true, ratingA: 10, label: 'Q1 (رواق)', zone: 'dry' },
  { id: 'ex3_s1', t: 'switch_2way', x: 550, y: 150, r: 0, way: 'A', label: 'S1', zone: 'dry' },
  { id: 'ex3_s2', t: 'switch_2way', x: 750, y: 150, r: 180, way: 'A', label: 'S2', zone: 'dry' },
  { id: 'ex3_lamp', t: 'lamp', x: 925, y: 225, r: 0, powerW: 60, label: 'H_COR', zone: 'dry' },
  { id: 'ex3_pe', t: 'pe_bar', x: 400, y: 375, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const EX3_STARTER_WIRES: ResWire[] = [
  { id: 'ew31', a: 'ex3_sup.L', b: 'ex3_rcd.L_IN', role: 'L', gauge: 6 },
  { id: 'ew32', a: 'ex3_sup.N', b: 'ex3_rcd.N_IN', role: 'N', gauge: 6 },
  { id: 'ew33', a: 'ex3_rcd.L_OUT', b: 'ex3_mcb.L_IN', role: 'L', gauge: 4 },
  { id: 'ew34', a: 'ex3_rcd.N_OUT', b: 'ex3_mcb.N_IN', role: 'N', gauge: 4 },
  { id: 'ew35', a: 'ex3_sup.PE', b: 'ex3_pe.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const EX3_SOL_WIRES: ResWire[] = [
  ...EX3_STARTER_WIRES,
  { id: 'ew36', a: 'ex3_mcb.L_OUT', b: 'ex3_s1.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'ew37', a: 'ex3_s1.L1', b: 'ex3_s2.L1', role: 'SW', gauge: 1.5 },
  { id: 'ew38', a: 'ex3_s1.L2', b: 'ex3_s2.L2', role: 'SW', gauge: 1.5 },
  { id: 'ew39', a: 'ex3_s2.COM', b: 'ex3_lamp.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'ew40', a: 'ex3_mcb.N_OUT', b: 'ex3_lamp.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'ew41', a: 'ex3_pe.PE4', b: 'ex3_lamp.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
];

export const RESIDENTIAL_EXAM_TASKS: readonly ResExamTaskSpec[] = [
  {
    id: 'res-ex-1',
    order: 1,
    title: 'المهمة 1: توصيل دارة إنارة آمنة ومحمية',
    scenario:
      'وصّل القاطع التفاضلي DDR 30mA بالقاطع الفرعي Q1 (10A)، ثم مرّر الطور L عبر القاطعة S1 لتغذية المصباح H1 وأوصله بالحيادي N والأرضي PE دون أخطاء.',
    maxPoints: 7,
    standardRef: 'NA CEI 60364-4-41',
    starter: { comps: EX1_STARTER_COMPS, wires: EX1_STARTER_WIRES },
    referenceSolution: { comps: EX1_STARTER_COMPS, wires: EX1_SOL_WIRES },
    grade: (comps, wires, analysis, safety) => {
      const mcb = comps.find((c) => c.t === 'mcb');
      const rcd = comps.find((c) => c.t === 'rcd');
      const lamp = comps.find((c) => c.t === 'lamp');
      const sw = comps.find((c) => c.t === 'switch_1way');
      const lampSim = lamp ? analysis.compResults[lamp.id] : undefined;

      // التحقق من استجابة القاطعة عند الفتح
      let offBlocksLamp = false;
      if (sw && lamp) {
        const flipped = cloneComps(comps).map((c) => (c.id === sw.id ? { ...c, on: false } : c));
        const check = analyzeResidential(flipped, cloneWires(wires));
        offBlocksLamp = !check.compResults[lamp.id]?.active && !check.compResults[lamp.id]?.liveDirectlyOnLoad;
      }

      const protOk = Boolean(
        rcd &&
          mcb &&
          analysis.compResults[rcd.id]?.voltageV === 230 &&
          analysis.compResults[mcb.id]?.voltageV === 230,
      );

      return [
        makeCrit('c_prot', 'تغذية القاطع التفاضلي والفرعي بشكل سليم', protOk, 2),
        makeCrit('c_sw', 'قطع الطور L حصراً عبر القاطعة S1 وتغذية المصباح', Boolean(lampSim?.active && offBlocksLamp), 2),
        makeCrit('c_pe', 'تأريض هيكل المصباح بموصل PE', Boolean(lampSim?.hasEarth), 2),
        makeCrit('c_safe', 'خلو التركيب من أي تنبيهات حرجة أو تحذيرات', safety.criticalCount === 0 && safety.warningCount === 0, 1),
      ];
    },
  },
  {
    id: 'res-ex-2',
    order: 2,
    title: 'المهمة 2: تدقيق وإصلاح أخطاء مأخذ المطبخ (2500W)',
    scenario:
      'يعاني مأخذ المطبخ الرطب (2500W) من زيادة حمل، سلك رفيع (1.5mm²)، وانعدام التأريض PE. عدّل معيار القاطع ومقطع الأسلاك وأضف التأريض ليعمل المأخذ بأمان.',
    maxPoints: 7,
    standardRef: 'NA CEI 60364-5-52',
    starter: { comps: EX2_STARTER_COMPS, wires: EX2_STARTER_WIRES },
    referenceSolution: { comps: EX2_SOL_COMPS, wires: EX2_SOL_WIRES },
    grade: (comps, wires, analysis, safety) => {
      const mcb = comps.find((c) => c.t === 'mcb');
      const sock = comps.find((c) => c.t === 'socket');
      const sockSim = sock ? analysis.compResults[sock.id] : undefined;
      const mcbOk = Boolean(mcb && (mcb.ratingA ?? 0) >= 16 && (mcb.ratingA ?? 0) <= 20 && analysis.compResults[mcb.id]?.trippedBy === 'none');
      const hasWireGaugeAlert = safety.alerts.some(
        (a) => a.code === 'UNDERSIZED_SOCKET_WIRE' || a.code === 'BREAKER_EXCEEDS_WIRE_GAUGE',
      );
      const gaugeOk =
        Boolean(sockSim?.active) &&
        !hasWireGaugeAlert &&
        wires.filter((w) => w.role === 'L' || w.role === 'N').length >= 4;

      return [
        makeCrit('c_mcb', 'تعديل معيار قاطع المآخذ إلى 16A–20A وتفادي الفصل الحراري', mcbOk, 2),
        makeCrit('c_gauge', 'ترقية موصلات تغذية المأخذ إلى مقطع ≥ 2.5mm²', gaugeOk, 2),
        makeCrit('c_pe', 'تأريض مأخذ المطبخ الرطب بموصل PE', Boolean(sockSim?.hasEarth && sockSim?.active), 2),
        makeCrit('c_safe', 'اجتياز فحص المراقب الذكي بنسبة 100%', safety.criticalCount === 0 && safety.warningCount === 0, 1),
      ];
    },
  },
  {
    id: 'res-ex-3',
    order: 3,
    title: 'المهمة 3: تنفيذ إنارة الذهاب والإياب الآمنة (Va-et-Vient)',
    scenario:
      'اربط قاطعتي الذهاب والإياب (S1 و S2) بناقلي الحركة والطور الراجع SW للتحكم في مصباح الرواق من نقطتين مع استمرارية الحيادي N والأرضي PE.',
    maxPoints: 6,
    standardRef: 'NA 10118 / CEI 60364',
    starter: { comps: EX3_STARTER_COMPS, wires: EX3_STARTER_WIRES },
    referenceSolution: { comps: EX3_STARTER_COMPS, wires: EX3_SOL_WIRES },
    grade: (comps, wires, analysis, safety) => {
      const twoWaySwitches = comps.filter((c) => c.t === 'switch_2way');
      const s1 = twoWaySwitches[0];
      const s2 = twoWaySwitches[1];
      const lamp = comps.find((c) => c.t === 'lamp');
      const lampSim = lamp ? analysis.compResults[lamp.id] : undefined;

      // التحقق من تبديل حالة المصباح عند قلب كل من S1 و S2
      let twoWayWorks = false;
      if (s1 && s2 && lamp) {
        const baseActive = Boolean(lampSim?.active);
        const flipS1 = cloneComps(comps).map((c) =>
          c.id === s1.id ? { ...c, way: (c.way === 'B' ? 'A' : 'B') as 'A' | 'B' } : c,
        );
        const flipS2 = cloneComps(comps).map((c) =>
          c.id === s2.id ? { ...c, way: (c.way === 'B' ? 'A' : 'B') as 'A' | 'B' } : c,
        );
        const r1 = analyzeResidential(flipS1, cloneWires(wires));
        const r2 = analyzeResidential(flipS2, cloneWires(wires));
        twoWayWorks =
          Boolean(r1.compResults[lamp.id]?.active) !== baseActive &&
          Boolean(r2.compResults[lamp.id]?.active) !== baseActive;
      }

      return [
        makeCrit('c_vav', 'تحكم ثنائي فعلي من القاطعتين S1 و S2', twoWayWorks, 3),
        makeCrit('c_pe', 'تأريض المصباح وتوفير الحيادي N بصفة مستمرة', Boolean(lampSim?.hasEarth && !lampSim?.liveDirectlyOnLoad), 2),
        makeCrit('c_safe', 'عدم وجود أي مخالفة تركيبية أو قِصر', safety.criticalCount === 0 && safety.warningCount === 0, 1),
      ];
    },
  },
];

export function getExamTaskById(id: string): ResExamTaskSpec {
  return RESIDENTIAL_EXAM_TASKS.find((t) => t.id === id) ?? RESIDENTIAL_EXAM_TASKS[0];
}

export function gradeExamTask(
  taskId: string,
  comps: ResComp[],
  wires: ResWire[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
): ResExamTaskSubmission {
  const task = getExamTaskById(taskId);
  const criteria = task.grade(comps, wires, analysis, safety);
  const pointsEarned = criteria.reduce((s, c) => s + c.points, 0);
  const passed = pointsEarned >= Math.ceil(task.maxPoints * 0.7) && safety.criticalCount === 0;
  const feedback = passed
    ? `تم إنجاز «${task.title}» بنجاح (${pointsEarned}/${task.maxPoints} نقاط) مع مطابقة قواعد السلامة.`
    : `حصلت على ${pointsEarned}/${task.maxPoints} نقاط في «${task.title}»؛ راجع البنود الناقصة وتنبيهات السلامة.`;

  return {
    taskId: task.id,
    title: task.title,
    pointsEarned,
    maxPoints: task.maxPoints,
    passed,
    criteria,
    alerts: safety.alerts,
    feedback,
  };
}

export function buildExamSummary(
  submissionsMap: Record<string, ResExamTaskSubmission>,
): ResExamSummary {
  const submissions = RESIDENTIAL_EXAM_TASKS.map(
    (task) =>
      submissionsMap[task.id] ?? {
        taskId: task.id,
        title: task.title,
        pointsEarned: 0,
        maxPoints: task.maxPoints,
        passed: false,
        criteria: [],
        alerts: [],
        feedback: 'لم يتم تسليم هذه المهمة بعد.',
      },
  );
  const maxScore = RESIDENTIAL_EXAM_TASKS.reduce((s, t) => s + t.maxPoints, 0);
  const scoreOutOf20 = submissions.reduce((s, sub) => s + sub.pointsEarned, 0);
  const scorePct = maxScore > 0 ? Math.round((scoreOutOf20 / maxScore) * 100) : 0;
  const passed = scoreOutOf20 >= 14;
  const gradeLabel =
    scoreOutOf20 >= 18
      ? 'ممتاز (إتقان مهني)'
      : scoreOutOf20 >= 16
        ? 'جيد جداً'
        : scoreOutOf20 >= 14
          ? 'ناجح (مستوفي الشروط)'
          : 'يحتاج إلى مراجعة وتدريب إضافي';

  return {
    scoreOutOf20,
    maxScore,
    scorePct,
    passed,
    gradeLabel,
    submissions,
    submittedCount: Object.keys(submissionsMap).length,
    totalTasks: RESIDENTIAL_EXAM_TASKS.length,
  };
}

export function buildResidentialReport(
  completedLessonIds: readonly string[],
  submissionsMap: Record<string, ResExamTaskSubmission>,
  riser: BuildingRiserAnalysis,
  nowIso = new Date().toISOString(),
): ResCompetencyReport {
  const examSummary = buildExamSummary(submissionsMap);
  const completedSet = new Set(completedLessonIds);
  const completedLessonTitles = RESIDENTIAL_LESSONS.filter((l) => completedSet.has(l.id)).map(
    (l) => `${l.trackLabel}: ${l.title}`,
  );

  const masteredStandards: string[] = [];
  if (completedSet.has('res-l1-lighting') || submissionsMap['res-ex-1']?.passed) {
    masteredStandards.push('NA CEI 60364 — قطع الطور عبر القاطعة وحماية 30mA');
  }
  if (completedSet.has('res-l2-two-way') || submissionsMap['res-ex-3']?.passed) {
    masteredStandards.push('تركيب الذهاب والإياب (Va-et-Vient) وتأريض نقاط الإنارة');
  }
  if (completedSet.has('res-l3-sockets') || submissionsMap['res-ex-2']?.passed) {
    masteredStandards.push('NA 10118 — مآخذ 2.5mm² وربط PE وتنسيق MCB ≤ 20A');
  }
  if (completedSet.has('res-l4-distribution') || completedSet.has('res-l5-specialized')) {
    masteredStandards.push('تنظيم لوحة التوزيع (AGCP / DDR / قضبان N و PE) والدوائر المخصصة');
  }

  const recommendations: string[] = [];
  if (completedLessonIds.length < RESIDENTIAL_LESSONS.length) {
    recommendations.push(
      `أكمل الدروس المتبقية (${RESIDENTIAL_LESSONS.length - completedLessonIds.length} دروس) لترسيخ التوصيل المعياري.`,
    );
  }
  if (examSummary.submittedCount < RESIDENTIAL_EXAM_TASKS.length) {
    recommendations.push('سلّم جميع مهام الاختبار العملي الثلاث للحصول على التقييم الشامل من 20.');
  } else if (!examSummary.passed) {
    recommendations.push('راجع مهام الاختبار التي لم تحقق علامة النجاح وأعد المحاولة في وضع الممارسة المستقلة.');
  }
  if (riser.verdict !== 'compliant') {
    recommendations.push('تحقق من إعدادات العمود الصاعد وهبوط التوتر والانتقائية الأمبيرية في قسم «الشقة والعمارة».');
  }
  if (recommendations.length === 0) {
    recommendations.push('أداء متميز! تم استيفاء جميع متطلبات السلامة والتركيبات السكنية بنجاح.');
  }

  return {
    generatedAtIso: nowIso,
    completedLessonsCount: completedLessonIds.length,
    totalLessonsCount: RESIDENTIAL_LESSONS.length,
    completedLessonTitles,
    examSummary,
    riserSummary: {
      totalApartments: riser.totalApartments,
      recommendedGaugeMm2: riser.recommendedRiserGaugeMm2,
      voltageDropPct: riser.voltageDropPct,
      verdict: riser.verdict,
    },
    masteredStandards,
    recommendations,
  };
}

export function formatReportAsText(report: ResCompetencyReport): string {
  const lines = [
    '=== التقرير الختامي: التركيبات الكهربائية للمباني السكنية ===',
    `التاريخ: ${report.generatedAtIso.slice(0, 10)}`,
    `إنجاز الدروس المتدرجة: ${report.completedLessonsCount} / ${report.totalLessonsCount}`,
    `نتيجة الاختبار العملي: ${report.examSummary.scoreOutOf20} / ${report.examSummary.maxScore} (${report.examSummary.gradeLabel})`,
    `حالة العمود الصاعد للشقة/العمارة: ${report.riserSummary.totalApartments} شقة · مقطع ${report.riserSummary.recommendedGaugeMm2}mm² · هبوط التوتر ${report.riserSummary.voltageDropPct.toFixed(2)}%`,
    '',
    '--- تفاصيل مهام الاختبار ---',
    ...report.examSummary.submissions.map(
      (s) => `- ${s.title}: ${s.pointsEarned}/${s.maxPoints} (${s.passed ? 'ناجح' : 'غير مكتمل'}) — ${s.feedback}`,
    ),
    '',
    '--- التوصيات ---',
    ...report.recommendations.map((r) => `• ${r}`),
  ];
  return lines.join('\n');
}

export function evaluateDraftForExamCheck(comps: ResComp[], wires: ResWire[]) {
  const analysis = analyzeResidential(comps, wires);
  const safety = evaluateResidentialSafety(comps, wires, analysis);
  return { analysis, safety };
}
