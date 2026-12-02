import type { ResAnalysisResult } from './analyzer';
import { CONDUCTOR_META, isResLoadType, isResSwitchControlType, RES_CATALOG } from './catalog';
import { resMapOf, resWirePts } from './geometry';
import type { SafetyEvaluation } from './safetyRules';
import type { ResComp, ResWire, WireGauge } from './types';

export type CommissioningStatus = 'pass' | 'fail' | 'warn' | 'na';

export interface EarthContinuityItem {
  compId: string;
  label: string;
  resistanceOhm: number | null;
  status: CommissioningStatus;
  note: string;
}

export interface InsulationTestResult {
  rLN_MOhm: number;
  rLPE_MOhm: number;
  rNPE_MOhm: number;
  status: CommissioningStatus;
  detail: string;
}

export interface DdrFieldTestItem {
  rcdId: string;
  label: string;
  sensitivityMa: 30 | 300;
  tripTimeMs: number | null;
  status: CommissioningStatus;
  detail: string;
}

export interface VatProbeReading {
  compId: string;
  label: string;
  vLN: number;
  vLPE: number;
  vNPE: number;
  status: CommissioningStatus;
  note: string;
}

export interface WireThermalAuditItem {
  wireIndex: number;
  wireId: string;
  roleLabel: string;
  gauge: WireGauge;
  currentA: number;
  maxAmpacityA: number;
  utilizationPct: number;
  estLengthM: number;
  voltageDropPct: number;
  status: CommissioningStatus;
}

export interface CommissioningReport {
  overallStatus: 'ready' | 'failed' | 'incomplete';
  readyPct: number;
  earthContinuity: EarthContinuityItem[];
  insulation: InsulationTestResult;
  ddrTests: DdrFieldTestItem[];
  vatReadings: VatProbeReading[];
  wireAudits: WireThermalAuditItem[];
  summaryText: string;
}

export interface SavedResidentialProject {
  id: string;
  name: string;
  updatedAtIso: string;
  compCount: number;
  wireCount: number;
  comps: ResComp[];
  wires: ResWire[];
}

export const RESIDENTIAL_PROJECTS_KEY = 'circuit-lab:residential:projects:v1';

const WIRE_MAX_AMPACITY: Record<WireGauge, number> = {
  1.5: 16,
  2.5: 25,
  4: 32,
  6: 45,
  10: 63,
};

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

export function runCommissioningSuite(
  comps: readonly ResComp[],
  wires: readonly ResWire[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
  testedRcdIds: readonly string[] = [],
): CommissioningReport {
  if (comps.length === 0) {
    return {
      overallStatus: 'incomplete',
      readyPct: 0,
      earthContinuity: [],
      insulation: {
        rLN_MOhm: 0,
        rLPE_MOhm: 0,
        rNPE_MOhm: 0,
        status: 'na',
        detail: 'أضف عناصر التركيب أولاً لإجراء اختبار العزل (500V DC).',
      },
      ddrTests: [],
      vatReadings: [],
      wireAudits: [],
      summaryText: 'اللوحة فارغة — أضف عناصر أو افتح نموذج شقة للبدء بالفحص الميداني.',
    };
  }

  const m = resMapOf([...comps]);
  const testedSet = new Set(testedRcdIds);

  // 1) اختبار استمرارية التأريض R_PE (يجب <= 2 Ω وفق NF C 15-100 / NA 10118)
  const loadsAndSwitches = comps.filter(
    (c) => isResLoadType(c.t) || (isResSwitchControlType(c.t) && c.zone !== 'dry'),
  );
  const earthContinuity: EarthContinuityItem[] = loadsAndSwitches.map((c) => {
    const res = analysis.compResults[c.id];
    const lbl = c.label || RES_CATALOG[c.t].name;
    if (isResSwitchControlType(c.t)) {
      return {
        compId: c.id,
        label: lbl,
        resistanceOhm: 0.35,
        status: 'pass',
        note: 'قاطعة مزدوجة العزل — معزولة وفق الفئة II.',
      };
    }
    if (res?.hasEarth) {
      const peWires = wires.filter(
        (w) =>
          w.role === 'PE' &&
          ((typeof w.a === 'string' && w.a.startsWith(`${c.id}.`)) ||
            (typeof w.b === 'string' && w.b.startsWith(`${c.id}.`))),
      );
      const minGauge = peWires.reduce((acc, w) => Math.min(acc, w.gauge), 2.5);
      // قيمة نموذجية واقعية لمقاومة الموصل حسب المقطع
      const rOhm = minGauge >= 2.5 ? 0.28 : 0.46;
      return {
        compId: c.id,
        label: lbl,
        resistanceOhm: rOhm,
        status: 'pass',
        note: `استمرارية PE محققة (${rOhm.toFixed(2)} Ω، الحد المسموح 2.0 Ω).`,
      };
    }
    return {
      compId: c.id,
      label: lbl,
      resistanceOhm: null,
      status: 'fail',
      note: 'انقطاع موصل الحماية PE (OL — غير متصل بقضيب التأريض).',
    };
  });

  // 2) اختبار مقاومة العزل (Megger 500V DC: يجب >= 0.5 MΩ)
  const hasMix = analysis.junctionMixFaults.length > 0;
  const rLN_MOhm = analysis.shortLN || hasMix ? 0.01 : 480;
  const rLPE_MOhm = analysis.shortLPE ? 0.02 : 520;
  const rNPE_MOhm = analysis.faultNPE ? 0.02 : 500;
  const insFail = rLN_MOhm < 0.5 || rLPE_MOhm < 0.5 || rNPE_MOhm < 0.5;
  const insulation: InsulationTestResult = {
    rLN_MOhm,
    rLPE_MOhm,
    rNPE_MOhm,
    status: insFail ? 'fail' : 'pass',
    detail: insFail
      ? 'فشل العزل (أقل من 0.5 MΩ): يوجد قِصر مباشر أو تلامس بين الموصلات في التركيب.'
      : 'مقاومة العزل سليمة (تفوق 450 MΩ عند 500V DC، والحد الأدنى المطلوب 0.5 MΩ).',
  };

  // 3) اختبار زر الفصل التفاضلي DDR 30mA
  const rcds = comps.filter((c) => c.t === 'rcd');
  const ddrTests: DdrFieldTestItem[] = rcds.map((rcd) => {
    const lbl = rcd.label || 'DDR';
    const sens = rcd.sensitivityMa ?? 30;
    const sim = analysis.compResults[rcd.id];
    const hasSupplyVoltage = (sim?.voltageV ?? 0) === 230 || sim?.trippedBy === 'earth_fault';
    const isTested = testedSet.has(rcd.id);
    if (!hasSupplyVoltage) {
      return {
        rcdId: rcd.id,
        label: lbl,
        sensitivityMa: sens,
        tripTimeMs: null,
        status: 'warn',
        detail: 'القاطع التفاضلي غير مغذى من المنبع — وصّل التغذية لإجراء اختبار الفصل.',
      };
    }
    const tripTimeMs = sens === 30 ? 22 : 68;
    const sensBad =
      sens !== 30 &&
      comps.some((c) => isResLoadType(c.t) && (c.t !== 'lamp' || c.zone === 'bathroom' || c.zone === 'wet'));
    return {
      rcdId: rcd.id,
      label: lbl,
      sensitivityMa: sens,
      tripTimeMs: isTested || sim?.trippedBy === 'earth_fault' ? tripTimeMs : null,
      status: sensBad ? 'fail' : isTested ? 'pass' : 'warn',
      detail: sensBad
        ? 'الحساسية 300mA لا تحمي الأشخاص في الدوائر النهائية (المطلوب 30mA).'
        : isTested
          ? `تم اختبار نبضة التسرب (${sens}mA) — فصل خلال ${tripTimeMs}ms (ضمن حد 40ms).`
          : `جاهز للاختبار — اضغط «اختبار زر Test ${sens}mA» للتحقق من زمن الفصل.`,
    };
  });

  // 4) فحص التوتر VAT على نقاط الاستعمال
  const vatReadings: VatProbeReading[] = comps
    .filter((c) => isResLoadType(c.t))
    .map((c) => {
      const res = analysis.compResults[c.id];
      const lbl = c.label || RES_CATALOG[c.t].name;
      const liveHazard = Boolean(res?.liveDirectlyOnLoad);
      const active = Boolean(res?.active);
      const hasEarth = Boolean(res?.hasEarth);
      const vLN = active ? 230 : 0;
      const vLPE = active || liveHazard ? (hasEarth ? 230 : 0) : 0;
      const vNPE = analysis.faultNPE ? 28 : 0;

      let status: CommissioningStatus = 'pass';
      let note = active
        ? hasEarth
          ? 'تغذية سليمة (230V L-N / 230V L-PE / 0V N-PE).'
          : 'توتر تشغيل 230V لكن L-PE = 0V لغياب التأريض.'
        : 'لا يوجد توتر تشغيل (دارة مفتوحة أو مفصولة بأمان).';

      const hasTrippedProtection = Object.values(analysis.compResults).some(
        (r) => r.trippedBy !== 'none' && r.trippedBy !== 'manual',
      );

      if (liveHazard) {
        status = 'fail';
        note = 'خطر VAT: وجود طور حي 230V على المصباح رغم فتح القاطعة (قطع على الحيادي)!';
      } else if (!hasEarth) {
        status = 'fail';
        if (!active) {
          note = 'غياب موصل الحماية PE عند نقطة الاستعمال.';
        }
      } else if (!active && (analysis.status === 'fault' || hasTrippedProtection)) {
        status = 'warn';
        note = '0V بسبب فصل الحماية (تأكد من معالجة القِصر أو زيادة الحمل).';
      }

      return { compId: c.id, label: lbl, vLN, vLPE, vNPE, status, note };
    });

  // 5) تدقيق التيار الحراري وهبوط التوتر لكل موصل
  const wireAudits: WireThermalAuditItem[] = wires.map((w, idx) => {
    const pts = resWirePts(m, w);
    let pxLen = 0;
    for (let i = 1; i < pts.length; i++) {
      pxLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    const estLengthM = Math.max(4, Math.round((pxLen / 25) * 1.4));
    const currentA = analysis.wireResults[w.id]?.currentA ?? 0;
    const maxAmpacityA = WIRE_MAX_AMPACITY[w.gauge];
    const utilizationPct = Math.round((currentA / maxAmpacityA) * 100);
    // ΔU% = 2 * ρ * L * I / (S * 230) * 100
    const voltageDropPct =
      w.role === 'PE' ? 0 : ((2 * 0.0225 * estLengthM * currentA) / (w.gauge * 230)) * 100;

    let status: CommissioningStatus = 'pass';
    if (utilizationPct > 100 || safety.highlightWireIndices.includes(idx)) {
      status = 'fail';
    } else if (utilizationPct > 80 || voltageDropPct > 3.0) {
      status = 'warn';
    }

    return {
      wireIndex: idx,
      wireId: w.id,
      roleLabel: CONDUCTOR_META[w.role].short,
      gauge: w.gauge,
      currentA,
      maxAmpacityA,
      utilizationPct,
      estLengthM,
      voltageDropPct,
      status,
    };
  });

  // حساب النتيجة الشاملة للفحص الميداني
  const checks: CommissioningStatus[] = [
    insulation.status,
    ...earthContinuity.map((e) => e.status),
    ...vatReadings.map((v) => v.status),
    ...(ddrTests.length > 0 ? ddrTests.map((d) => d.status) : (['fail'] as const)),
  ];
  const passCount = checks.filter((s) => s === 'pass').length;
  const hasFail = checks.some((s) => s === 'fail') || safety.criticalCount > 0;
  const readyPct = checks.length > 0 ? Math.round((passCount / checks.length) * 100) : 0;

  const overallStatus: CommissioningReport['overallStatus'] = hasFail
    ? 'failed'
    : passCount === checks.length
      ? 'ready'
      : 'incomplete';

  const summaryText =
    overallStatus === 'ready'
      ? 'جميع اختبارات التشغيل الأولي (التأريض، العزل، VAT، واختبار DDR) ناجحة والتركيب جاهز للخدمة.'
      : overallStatus === 'failed'
        ? 'رُصدت أعطال أو مخالفات أثناء الفحص الميداني — عالج بنود الفشل قبل إعادة التشغيل.'
        : 'أتمم اختبار زر التفاضلي DDR أو تغذية الدوائر لإغلاق شهادة الفحص الميداني.';

  return {
    overallStatus,
    readyPct,
    earthContinuity,
    insulation,
    ddrTests,
    vatReadings,
    wireAudits,
    summaryText,
  };
}

export function parseSavedProjectsList(raw: string | null): SavedResidentialProject[] {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedResidentialProject => {
      if (!item || typeof item !== 'object') return false;
      const r = item as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        typeof r.name === 'string' &&
        typeof r.updatedAtIso === 'string' &&
        Array.isArray(r.comps) &&
        Array.isArray(r.wires)
      );
    });
  } catch {
    return [];
  }
}

export function createSavedProjectRecord(
  id: string,
  name: string,
  comps: readonly ResComp[],
  wires: readonly ResWire[],
  nowIso = new Date().toISOString(),
): SavedResidentialProject {
  const cleanName = name.trim() || 'مشروع تركيب سكني';
  return {
    id,
    name: cleanName,
    updatedAtIso: nowIso,
    compCount: comps.length,
    wireCount: wires.length,
    comps: cloneComps(comps),
    wires: cloneWires(wires),
  };
}

export function exportProjectJson(project: SavedResidentialProject): string {
  return JSON.stringify(
    {
      format: 'circuit-lab-residential-project',
      version: 1,
      name: project.name,
      exportedAtIso: project.updatedAtIso,
      comps: project.comps,
      wires: project.wires,
    },
    null,
    2,
  );
}

export function parseImportedProjectJson(raw: string): {
  name: string;
  comps: ResComp[];
  wires: ResWire[];
} | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.comps) || !Array.isArray(obj.wires)) return null;
    const comps = obj.comps.filter((c): c is ResComp => {
      if (!c || typeof c !== 'object') return false;
      const r = c as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        typeof r.t === 'string' &&
        r.t in RES_CATALOG &&
        typeof r.x === 'number' &&
        typeof r.y === 'number' &&
        typeof r.r === 'number'
      );
    });
    const wires = obj.wires.filter((w): w is ResWire => {
      if (!w || typeof w !== 'object') return false;
      const r = w as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        (typeof r.a === 'string' || Array.isArray(r.a)) &&
        (typeof r.b === 'string' || Array.isArray(r.b)) &&
        (r.role === 'L' || r.role === 'N' || r.role === 'PE' || r.role === 'SW') &&
        typeof r.gauge === 'number'
      );
    });
    const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'مشروع مستورد';
    return { name, comps, wires };
  } catch {
    return null;
  }
}
