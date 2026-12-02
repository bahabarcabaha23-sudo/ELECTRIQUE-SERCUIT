import { colorBands } from './colorCode';
import { wireFlows } from './flow';
import { fVs, readingOf } from './format';
import { AMMETER_RANGES, VOLTMETER_RANGES } from './options';
import { simulate } from './simulator';
import { isCircuitComplete, pickRange } from './status';
import { analyzeTopology } from './topology';
import {
  EXERCISES,
  GRADE_ORDER,
  GRADE_PLAN,
  REMEDIAL_IDS,
  evaluateExercise,
  resolveExercise,
} from './exercises';
import {
  adaptDifficulty,
  buildExam,
  emptyGradeProgress,
  finalizeExam,
  isExamUnlocked,
  pickNextExercise,
  recordCompletion,
  recordSkip,
  starsFor,
} from './progression';
import { parseProgressData } from '../db/progress';
import { clampView, fitView, WH, WW, zoomedView, zoomInfo } from '../board/viewMath';
import type { Comp, Wire } from './types';

const base: Comp[] = [
  { id: 'B', t: 'battery', x: 300, y: 300, r: 0, V: 4.5 },
  { id: 'S', t: 'switch', x: 500, y: 300, r: 0, on: true },
  { id: 'L', t: 'lamp', x: 700, y: 300, r: 0, V: 6 },
];
const lit = (w: Wire[]) => simulate(base, w).results.L.o > 0;
const chain: Wire[] = [
  { a: 'B.1', b: [400, 300] },
  { a: [400, 300], b: 'S.0' },
  { a: 'S.1', b: [600, 300] },
  { a: [600, 300], b: 'L.0' },
  { a: 'L.1', b: [750, 400] },
  { a: [750, 400], b: [250, 400] },
  { a: [250, 400], b: 'B.0' },
];
const tj: Wire[] = [
  { a: 'B.1', b: 'S.0' },
  { a: 'S.1', b: 'L.0' },
  { a: 'L.1', b: [750, 400] },
  { a: [750, 400], b: [500, 400] },
  { a: [500, 400], b: [250, 400] },
  { a: [300, 400], b: 'B.0' },
];

// حالات isCircuitComplete
const completeSim = simulate(base, chain);
const missingWireSim = simulate(base, chain.slice(0, 3));
const danglingWire: Wire[] = [...chain, { a: [400, 300], b: [400, 200] }];
const danglingSim = simulate(base, danglingWire);

// حالات colorBands
const bandNames = (R: number) => colorBands(R).slice(0, 3).map((b) => b.nameAr).join('/');

// دارة على التفرع للتحقق من اتجاه الأسهم في الفرعين
const parComps: Comp[] = [
  { id: 'B', t: 'battery', x: 200, y: 300, r: 0, V: 6 },
  { id: 'L1', t: 'lamp', x: 500, y: 200, r: 0, V: 6 },
  { id: 'L2', t: 'lamp', x: 500, y: 400, r: 0, V: 6 },
];
const parWires: Wire[] = [
  { a: 'B.1', b: [350, 300] },
  { a: [350, 300], b: 'L1.0' },
  { a: [350, 300], b: 'L2.0' },
  { a: 'L1.1', b: [650, 300] },
  { a: 'L2.1', b: [650, 300] },
  { a: [650, 300], b: [650, 500] },
  { a: [650, 500], b: [150, 500] },
  { a: [150, 500], b: 'B.0' },
];
const parSim = simulate(parComps, parWires);
const parFlows = wireFlows(parComps, parWires, parSim);

// حالات viewMath: ثبات نقطة التكبير، الحدود (400% و 800%)، واحتواء fitView للنسب العريضة والطولية
const vbStart = [100, 80, 550] as const;
const focus: [number, number] = [420, 310];
const vbZoomed = zoomedView([...vbStart], 1.25, focus, 400);
const beforeU = (focus[0] - vbStart[0]) / vbStart[2];
const beforeV = (focus[1] - vbStart[1]) / ((vbStart[2] * WH) / WW);
const afterU = (focus[0] - vbZoomed[0]) / vbZoomed[2];
const afterV = (focus[1] - vbZoomed[1]) / ((vbZoomed[2] * WH) / WW);
const fixedPointOk = Math.abs(beforeU - afterU) < 1e-9 && Math.abs(beforeV - afterV) < 1e-9;

const infoMin = zoomInfo(clampView([0, 0, WW * 2], 400), 400);
const infoMax400 = zoomInfo(clampView([200, 150, 50], 400), 400);
const infoMax800 = zoomInfo(clampView([200, 150, 50], 800), 800);
const boundsOk =
  infoMin.pct === 100 && !infoMin.canOut && infoMin.canIn &&
  infoMax400.pct === 400 && !infoMax400.canIn && infoMax400.canOut &&
  infoMax800.pct === 800 && !infoMax800.canIn && infoMax800.canOut;

const fitBounds = { x1: 300, y1: 200, x2: 700, y2: 520 };
const pad = 40;
const effContains = (aspect: number) => {
  const vb = fitView(fitBounds, pad, 400, aspect);
  const w = vb[2];
  const h = (w * WH) / WW;
  const effA = Math.min(WW / WH, aspect);
  const visW = Math.max(w, h * aspect);
  const visH = w / effA;
  const visX = vb[0] - (visW - w) / 2;
  const visY = vb[1] - (visH - h) / 2;
  return (
    visX <= fitBounds.x1 - pad + 1e-6 &&
    visX + visW >= fitBounds.x2 + pad - 1e-6 &&
    visY <= fitBounds.y1 - pad + 1e-6 &&
    visY + visH >= fitBounds.y2 + pad - 1e-6
  );
};
const fitLandscape = fitView(fitBounds, pad, 400, 16 / 9);
const fitPortrait = fitView(fitBounds, pad, 400, 0.7);
const fitOk = effContains(16 / 9) && effContains(0.7) && fitPortrait[2] < fitLandscape[2];

// ==================== اختبارات الطوبولوجيا والتمارين والاختبار ====================
// 1. طوبولوجيا التسلسل والتفرع واستثناء الفولطمتر من درجة العقدة
const serVmComps: Comp[] = [
  { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
  { id: 'L1', t: 'lamp', x: 400, y: 200, r: 0, V: 3 },
  { id: 'L2', t: 'lamp', x: 600, y: 200, r: 0, V: 3 },
  { id: 'V', t: 'voltmeter', x: 400, y: 350, r: 0 },
];
const serVmWires: Wire[] = [
  { a: 'B.1', b: 'L1.0' },
  { a: 'L1.1', b: 'L2.0' },
  { a: 'L2.1', b: 'B.0' },
  { a: 'V.1', b: 'L1.0' },
  { a: 'V.0', b: 'L1.1' },
];
const serVmTopo = analyzeTopology(serVmComps, simulate(serVmComps, serVmWires));
const parTopo = analyzeTopology(parComps, parSim);

// فولطمتر على التسلسل
const vmSeriesComps: Comp[] = [
  { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
  { id: 'L', t: 'lamp', x: 400, y: 200, r: 0, V: 6 },
  { id: 'V', t: 'voltmeter', x: 600, y: 200, r: 0 },
];
const vmSeriesWires: Wire[] = [
  { a: 'B.1', b: 'L.0' },
  { a: 'L.1', b: 'V.0' },
  { a: 'V.1', b: 'B.0' },
];
const vmSeriesSim = simulate(vmSeriesComps, vmSeriesWires);
const vmSeriesTopo = analyzeTopology(vmSeriesComps, vmSeriesSim);

// أمبيرمتر على التفرع
const amParComps: Comp[] = [
  { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
  { id: 'L', t: 'lamp', x: 450, y: 200, r: 0, V: 6 },
  { id: 'A', t: 'ammeter', x: 450, y: 350, r: 0 },
];
const amParWires: Wire[] = [
  { a: 'B.1', b: 'L.0' },
  { a: 'L.1', b: 'B.0' },
  { a: 'A.1', b: 'L.0' },
  { a: 'A.0', b: 'L.1' },
];
const amParSim = simulate(amParComps, amParWires);
const amParTopo = analyzeTopology(amParComps, amParSim);

// 2. اتساق جدول GRADE_PLAN وحلول جميع التمارين عبر بذور متعددة
const gradePlanOk = GRADE_ORDER.every((g) => {
  const plan = GRADE_PLAN[g];
  if (plan.exerciseIds.length < 5) return false;
  return plan.exerciseIds.every((id) => {
    const ex = EXERCISES[id];
    return !!ex && ex.grade === g && ex.palette.every((t) => plan.allowed.includes(t));
  });
});

let allSolutionsPass = true;
const solutionFailures: string[] = [];
for (const baseEx of Object.values(EXERCISES)) {
  for (const seed of [1, 2, 7, 42]) {
    const resEx = resolveExercise(baseEx, seed);
    const sim = simulate(resEx.solution.comps, resEx.solution.wires);
    const ansMap: Record<string, string> = {};
    if (resEx.questions?.length) {
      const prelim = evaluateExercise(resEx, resEx.solution, sim, {});
      for (const a of prelim.answers) {
        if (a.expected !== null) ansMap[a.id] = String(Number(a.expected.toFixed(2)));
      }
    }
    const ev = evaluateExercise(resEx, resEx.solution, sim, ansMap);
    if (!ev.solved) {
      allSolutionsPass = false;
      solutionFailures.push(`${baseEx.id}@${seed}: ${ev.rules.filter((r) => !r.ok).map((r) => r.id).join(',')}`);
    }
  }
}
if (!allSolutionsPass) {
  console.error('Solution failures:', solutionFailures);
}

// 3. اختبارات التخريب والتشخيص بالأولوية
const ex1 = resolveExercise(EXERCISES['1am-1'], 1);
const ex1OpenComps = ex1.solution.comps.map((c) => (c.t === 'switch' ? { ...c, on: false } : c));
const diagOpen = evaluateExercise(ex1, { comps: ex1OpenComps, wires: ex1.solution.wires }, simulate(ex1OpenComps, ex1.solution.wires));
const diagLoose = evaluateExercise(ex1, { comps: ex1.solution.comps, wires: ex1.solution.wires.slice(1) }, simulate(ex1.solution.comps, ex1.solution.wires.slice(1)));

const ex2am1 = resolveExercise(EXERCISES['2am-1'], 1);
const diagAmShort = evaluateExercise(ex2am1, { comps: amParComps, wires: amParWires }, amParSim);

const ex2am2 = resolveExercise(EXERCISES['2am-2'], 1);
const diagVmSeries = evaluateExercise(ex2am2, { comps: vmSeriesComps, wires: vmSeriesWires }, vmSeriesSim);

// 4. اختبارات التقدم والنجوم والتمرين العلاجي والاختبار الختامي
const starsOk =
  starsFor(0, 0) === 3 &&
  starsFor(1, 0) === 3 &&
  starsFor(2, 0) === 2 &&
  starsFor(3, 1) === 2 &&
  starsFor(4, 0) === 1 &&
  starsFor(1, 2) === 1;

let gpTest = emptyGradeProgress();
const r1 = recordCompletion(gpTest, EXERCISES['1am-1'], 1);
gpTest = r1.next;
const r2 = recordCompletion(gpTest, EXERCISES['1am-2'], 1);
gpTest = r2.next;
const remedialTriggeredOk =
  r1.triggeredRemedial === null &&
  r2.triggeredRemedial === REMEDIAL_IDS[0] &&
  gpTest.pendingRemedialId === REMEDIAL_IDS[0] &&
  pickNextExercise('1AM', gpTest) === REMEDIAL_IDS[0];

const adaptDownOk = adaptDifficulty(gpTest, EXERCISES['1am-3']) === -1;
let gpUp = emptyGradeProgress();
gpUp = recordCompletion(gpUp, EXERCISES['1am-1'], 3).next;
gpUp = recordCompletion(gpUp, EXERCISES['1am-2'], 3).next;
const adaptUpOk = adaptDifficulty(gpUp, EXERCISES['1am-3']) === 1;

let gpExamLock = emptyGradeProgress();
for (const id of ['1am-1', '1am-2', '1am-3', '1am-4']) {
  gpExamLock = recordCompletion(gpExamLock, EXERCISES[id], 3).next;
}
gpExamLock = recordSkip(gpExamLock, '1AM', '1am-5');
gpExamLock = recordSkip(gpExamLock, '1AM', '1am-6');
const unlockedAt4of6 = isExamUnlocked('1AM', gpExamLock); // 4/6 = 66.7% -> false
gpExamLock = recordCompletion(gpExamLock, EXERCISES['1am-5'], 2).next;
const unlockedAt5of6 = isExamUnlocked('1AM', gpExamLock); // 5/6 = 83.3% -> true

const examA = buildExam('2AM', 99);
const examB = buildExam('2AM', 99);
const examBuildOk =
  examA.length === 5 &&
  new Set(examA.map((x) => x.id)).size === 5 &&
  examA.every((x) => x.guidance === 'open' && x.effectiveMaxHint === 0) &&
  JSON.stringify(examA.map((x) => [x.id, x.resolvedParams])) === JSON.stringify(examB.map((x) => [x.id, x.resolvedParams]));

const examResult = finalizeExam(99, examA, [1, 2, 3, null, 1], '2026-11-30T00:00:00Z');
const examScoreOk =
  examResult.record.score === 11 && // 4 + 2 + 1 + 0 + 4
  examResult.suggestedIds.length === 3;

// 5. استرداد البيانات التالفة من localStorage
const corrupt1 = parseProgressData('not-valid-json');
const corrupt2 = parseProgressData(JSON.stringify({ version: 1, activeProfileId: 'x', profiles: [{ id: 'x', name: 'A', grades: {} }] }));
const corruptOk =
  corrupt1.profiles.length === 0 &&
  corrupt1.activeProfileId === null &&
  corrupt2.profiles.length === 0 &&
  corrupt2.activeProfileId === null;

const checks: [string, boolean][] = [
  ['سلك مع سلك', lit(chain)],
  ['تفرّع على جسم سلك', lit(tj)],
  ['دارة مفتوحة', !lit(chain.slice(0, 3))],
  ['حالة مغلقة', completeSim.status === 'closed'],
  ['isCircuitComplete: دارة كاملة', isCircuitComplete(completeSim, base)],
  ['isCircuitComplete: ناقصة بعد حذف أسلاك', !isCircuitComplete(missingWireSim, base)],
  ['isCircuitComplete: طرف سلك حر', !isCircuitComplete(danglingSim, base)],
  ['colorBands: 10', bandNames(10) === 'بني/أسود/أسود'],
  ['colorBands: 22', bandNames(22) === 'أحمر/أحمر/أسود'],
  ['colorBands: 100', bandNames(100) === 'بني/أسود/بني'],
  ['colorBands: 470', bandNames(470) === 'أصفر/بنفسجي/بني'],
  ['colorBands: 1000', bandNames(1000) === 'بني/أسود/أحمر'],
  ['pickRange: أمبيرمتر', pickRange(0.008, AMMETER_RANGES) === 0.01 && pickRange(0.38, AMMETER_RANGES) === 0.5 && pickRange(4, AMMETER_RANGES) === 3],
  ['pickRange: فولطمتر', pickRange(2.4, VOLTMETER_RANGES) === 3 && pickRange(4.5, VOLTMETER_RANGES) === 6 && pickRange(12, VOLTMETER_RANGES) === 15],
  ['fVs وreadingOf: إشارة الفولطمتر', fVs(-4.5) === '-4.50 V' && readingOf({ id: 'V1', t: 'voltmeter', x: 0, y: 0, r: 0 }, { i: 0, dv: -4.5, o: 0 }) === '-4.50 V'],
  ['wireFlows: اتجاه التيار في التفرع', parFlows[0] > 0.9 && parFlows[1] > 0.45 && parFlows[2] > 0.45 && parFlows[3] > 0.45 && parFlows[4] > 0.45 && parFlows[5] > 0.9 && parFlows[6] > 0.9 && parFlows[7] > 0.9],
  ['viewMath: ثبات نقطة التكبير', fixedPointOk],
  ['viewMath: حدود التكبير 400% و800%', boundsOk],
  ['viewMath: ملاءمة النسب العريضة والطولية', fitOk],
  ['topology: الفولطمتر لا يقطع التسلسل وتُكشف وضعيته', serVmTopo.inSeries('L1', 'L2') && serVmTopo.voltmeterAcrossComp('V', 'L1') && parTopo.inParallel('L1', 'L2')],
  ['topology: كشف الفولطمتر على التسلسل والأمبيرمتر على التفرع', vmSeriesTopo.voltmeterInSeries('V') && amParTopo.ammeterInParallel('A')],
  ['GRADE_PLAN: اتساق المستويات والتمارين والأدوات', gradePlanOk],
  ['EXERCISES: نجاح الحل المرجعي لجميع التمارين (24+4) عبر 4 بذور', allSolutionsPass],
  ['تشخيص الأعطال: قاطعة مفتوحة وسلك ناقص', diagOpen.diagnostics[0]?.code === 'open_switch' && diagLoose.diagnostics[0]?.code === 'loose_or_dangling'],
  ['تشخيص الأعطال: قِصر الأمبيرمتر وفولطمتر التسلسل', diagAmShort.diagnostics[0]?.code === 'short' && diagVmSeries.diagnostics[0]?.code === 'wrong_meter'],
  ['progression: النجوم وتكييف الصعوبة والتمرين العلاجي', starsOk && remedialTriggeredOk && adaptDownOk && adaptUpOk],
  ['progression: فتح الاختبار عند 70%+ منجز', !unlockedAt4of6 && unlockedAt5of6],
  ['buildExam & finalizeExam: 5 بنود حتمية وعلامة /20', examBuildOk && examScoreOk],
  ['parseProgressData: استرداد البيانات التالفة بأمان', corruptOk],
];

checks.forEach(([n, ok]) => console.log(ok ? '✓' : '✗', n));
if (checks.some(([, ok]) => !ok)) throw new Error('selftest failed');
