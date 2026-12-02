import {
  CONDUCTOR_META,
  isResDedicatedApplianceType,
  isResLoadType,
  minWireGaugeForLoad,
  RES_CATALOG,
  ZONE_LABELS,
} from './catalog';
import { resMapOf } from './geometry';
import type { ResAnalysisResult } from './analyzer';
import type { ResComp, ResEnd, ResWire, WireGauge } from './types';

export type AlertSeverity = 'critical' | 'warning' | 'info';
export type RuleEnforcement = 'mandatory' | 'educational';

export interface LiveAlert {
  id: string;
  code: string;
  severity: AlertSeverity;
  enforcement: RuleEnforcement;
  standardRef: string;
  title: string;
  locationLabel: string;
  reason: string;
  hazard: string;
  fix: string;
  compIds: string[];
  wireIndices: number[];
}

export interface SafetyEvaluation {
  alerts: LiveAlert[];
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  scorePct: number;
  verdict: 'empty' | 'danger' | 'warning' | 'compliant';
  highlightCompIds: string[];
  highlightWireIndices: number[];
  disclaimer: string;
}

export const RESIDENTIAL_DISCLAIMER =
  'أداة محاكاة تعليمية استرشادية تستند إلى قواعد NA CEI 60364 وNA 10118 وIEC 60364، ولا تُعد شهادة مطابقة رسمية.';

/** الحد الأقصى للتيار المسموح به للقاطع حسب مقطع الموصل (قواعد NA 10118 / NA CEI 60364) */
const MAX_BREAKER_FOR_GAUGE: Record<WireGauge, number> = {
  1.5: 16,
  2.5: 20,
  4: 25,
  6: 32,
  10: 45,
};

function compName(c: ResComp): string {
  return c.label ? `${RES_CATALOG[c.t].name} (${c.label})` : RES_CATALOG[c.t].name;
}

function wireCompId(e: ResEnd): string | null {
  if (Array.isArray(e)) return null;
  const dot = e.indexOf('.');
  return dot === -1 ? null : e.slice(0, dot);
}

/** تقييم قواعد السلامة والمعايير وإصدار تنبيهات المراقب الذكي الآني */
export function evaluateResidentialSafety(
  comps: ResComp[],
  wires: ResWire[],
  analysis: ResAnalysisResult,
): SafetyEvaluation {
  const alerts: LiveAlert[] = [];
  const m = resMapOf(comps);

  if (comps.length === 0) {
    return {
      alerts,
      criticalCount: 0,
      warningCount: 0,
      infoCount: 0,
      scorePct: 100,
      verdict: 'empty',
      highlightCompIds: [],
      highlightWireIndices: [],
      disclaimer: RESIDENTIAL_DISCLAIMER,
    };
  }

  // 1) غياب مصدر التغذية
  if (!analysis.topology.hasSupply) {
    alerts.push({
      id: 'missing_supply',
      code: 'NO_SUPPLY',
      severity: 'warning',
      enforcement: 'educational',
      standardRef: 'أساسيات التركيب السكني',
      title: 'غياب مصدر التغذية 230V',
      locationLabel: 'لوحة التغذية الرئيسية',
      reason: 'لم يتم إدراج عنصر «مصدر التغذية 230V» في مخطط التركيب.',
      hazard: 'لا يمكن تحليل مسارات الطور (L) والحيادي (N) والتأريض (PE) أو قياس الجهد.',
      fix: 'أضف عنصر «مصدر التغذية 230V» من قائمة الحماية والتوزيع وصِله بمدخل القاطع الرئيسي أو التفاضلي.',
      compIds: [],
      wireIndices: [],
    });
  }

  // 2) دارة قصر بين الطور والحيادي L-N
  if (analysis.shortLN) {
    const lnFaultWires = Object.values(analysis.wireResults)
      .filter((w) => w.fault === 'short_ln')
      .map((w) => w.wireIndex);
    const tripped = comps
      .filter((c) => analysis.compResults[c.id]?.trippedBy === 'short')
      .map((c) => c.id);
    alerts.push({
      id: 'short_ln',
      code: 'SHORT_LN',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364 / IEC 60364-4-43',
      title: 'دارة قِصر مباشرة بين الطور (L) والحيادي (N)',
      locationLabel: 'مسار الطور والحيادي المشترك',
      reason: 'تم ربط موصل الطور (L) مباشرة بالموصل الحيادي (N) دون المرور عبر حمل كهربائي.',
      hazard: 'تيار قِصر عالٍ جداً يؤدي إلى شرارة، ذوبان العوازل، خطر حريق، وفصل فوري للقواطع.',
      fix: 'افصل الوصلة المباشرة بين L و N، وتأكد من وجود الحمل (مصباح أو مأخذ) بين الطور والحيادي.',
      compIds: tripped,
      wireIndices: lnFaultWires,
    });
  }

  // 3) تماس الطور مع التأريض L-PE
  if (analysis.shortLPE) {
    const lpeFaultWires = Object.values(analysis.wireResults)
      .filter((w) => w.fault === 'short_lpe')
      .map((w) => w.wireIndex);
    const tripped = comps
      .filter((c) => analysis.compResults[c.id]?.trippedBy === 'earth_fault')
      .map((c) => c.id);
    alerts.push({
      id: 'short_lpe',
      code: 'SHORT_LPE',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364 / IEC 60364-4-41',
      title: 'تسرب خطير: اتصال الطور (L) بموصل التأريض (PE)',
      locationLabel: 'مسار الطور وموصل الحماية PE',
      reason: 'اتصل الطور مباشرة بدائرة التأريض (PE) أو بهيكل مؤرّض.',
      hazard: 'خطر صعق كهربائي قاتل وتكهرب الهياكل المعدنية، مما يستوجب فصل القاطع التفاضلي DDR فوراً.',
      fix: 'أزل التوصيل الخاطئ بين الطور وخط PE، وتحقق من عزل الموصلات داخل العلب والأجهزة.',
      compIds: tripped,
      wireIndices: lpeFaultWires,
    });
  }

  // 4) ربط الحيادي بالتأريض N-PE بعد المصدر
  if (analysis.faultNPE && !analysis.shortLPE) {
    alerts.push({
      id: 'fault_npe',
      code: 'FAULT_NPE',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364 (نظام التأريض TT)',
      title: 'ربط غير مسموح بين الحيادي (N) والتأريض (PE)',
      locationLabel: 'شبكة الحيادي والتأريض',
      reason: 'تم ربط الموصل الحيادي (N) بموصل الحماية (PE) داخل التركيب السكني.',
      hazard: 'يسبب فصلاً عشوائياً للقاطع التفاضلي DDR ويعطّل التمييز السليم لدائرة التسرب في نظام TT.',
      fix: 'افصل تماماً بين قضيب الحيادي (N) وقضيب التأريض (PE) داخل لوحة التوزيع وخارجها.',
      compIds: comps.filter((c) => c.t === 'n_bar' || c.t === 'pe_bar' || c.t === 'rcd').map((c) => c.id),
      wireIndices: [],
    });
  }

  // 5) أخطاء خلط الموصلات داخل علبة التفرع
  for (const jmf of analysis.junctionMixFaults) {
    alerts.push({
      id: `junction_mix_${jmf.compId}`,
      code: 'JUNCTION_MIX',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA 10118 / قواعد التمديد والعلب',
      title: `خلط موصلات مختلفة داخل علبة التفرع (${jmf.compLabel})`,
      locationLabel: jmf.compLabel,
      reason: `تم تجميع أدوار مختلفة (${jmf.roles.join(' + ')}) على نفس عقدة التوصيل داخل علبة التفرع.`,
      hazard: 'يؤدي إلى قِصر كهربائي مباشر أو إلغاء وظيفة القاطعة أو انتقال الجهد إلى خطوط غير مقصودة.',
      fix: 'خصص علبة تفرع/مربطاً مستقلاً لكل قطبية (L أو N أو PE أو SW)، ولا تجمع L و N أو SW على نفس العقدة.',
      compIds: [jmf.compId],
      wireIndices: jmf.wireIndices,
    });
  }

  // 6) وصل القاطعة على الحيادي بدل الطور
  for (const swId of analysis.switchOnNeutralIds) {
    const sw = m.get(swId);
    if (!sw) continue;
    const swWireIdxs = wires
      .map((w, idx) => ({ w, idx }))
      .filter(({ w }) => wireCompId(w.a) === swId || wireCompId(w.b) === swId)
      .map((x) => x.idx);
    alerts.push({
      id: `switch_neutral_${swId}`,
      code: 'SWITCH_ON_NEUTRAL',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364 / IEC 60364-5-53',
      title: `توصيل القاطعة على الحيادي (N) بدل الطور (${compName(sw)})`,
      locationLabel: compName(sw),
      reason: 'تم إدخال الموصل الحيادي (N) إلى القاطعة بينما بقي الطور (L) موصولاً مباشرة نحو المصباح.',
      hazard: 'يبقى المصباح وحامله تحت توتر 230V خطير حتى عندما تكون القاطعة مفتوحة، مما يعرض المستعمل للصعق عند الصيانة.',
      fix: 'انقل القاطعة لتقطع الطور (L) القادم من القاطع الفرعي MCB، وأعد وصل الحيادي (N) مباشرة إلى قطب N في المصباح.',
      compIds: [swId],
      wireIndices: swWireIdxs,
    });
  }

  // 7) فحص غياب القاطع التفاضلي 30mA (RCD/DDR) مع وجود تغذية وأحمال
  const rcds = comps.filter((c) => c.t === 'rcd');
  const loads = comps.filter((c) => isResLoadType(c.t));
  if (analysis.topology.hasSupply && loads.length > 0 && rcds.length === 0) {
    alerts.push({
      id: 'missing_rcd',
      code: 'MISSING_RCD',
      severity: 'critical',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364-4-41',
      title: 'غياب القاطع التفاضلي (DDR 30mA) لحماية الأشخاص',
      locationLabel: 'لوحة الحماية والتوزيع',
      reason: 'التركيب يغذي أحمالاً منزلية دون المرور عبر قاطع تفاضلي حساسيته 30mA.',
      hazard: 'عند حدوث تسرب تيار إلى هيكل جهاز أو ملامسة غير مباشرة، لن يفصل التيار بسرعة كافية لمنع الصعق القاتل.',
      fix: 'أضف قاطعاً تفاضلياً DDR بحساسية 30mA في لوحة التوزيع قبل القواطع الفرعية MCB.',
      compIds: loads.map((l) => l.id),
      wireIndices: [],
    });
  }

  for (const rcd of rcds) {
    if ((rcd.sensitivityMa ?? 30) > 30 && loads.length > 0) {
      alerts.push({
        id: `rcd_sens_${rcd.id}`,
        code: 'RCD_HIGH_SENSITIVITY',
        severity: 'critical',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-4-41',
        title: `حساسية القاطع التفاضلي (${rcd.sensitivityMa}mA) غير كافية لحماية الدوائر النهائية`,
        locationLabel: compName(rcd),
        reason: 'تم ضبط القاطع التفاضلي على 300mA لدوائر الإنارة/المآخذ التي تستوجب حساسية 30mA.',
        hazard: 'تيار تسرب بين 30mA و300mA كافٍ للتسبب في رجفان قلبي قاتل دون أن يفصل القاطع.',
        fix: 'اضبط حساسية القاطع التفاضلي للدوائر النهائية والمآخذ والمناطق الرطبة على 30mA.',
        compIds: [rcd.id],
        wireIndices: [],
      });
    }
  }

  // 8) فحص غياب التأريض أو الحيادي وقواعد المناطق الرطبة والحمام
  for (const load of loads) {
    const res = analysis.compResults[load.id];
    const zone = load.zone ?? 'dry';
    const isWetOrBath = zone === 'wet' || zone === 'bathroom';

    if ((load.t === 'socket' || isResDedicatedApplianceType(load.t)) && !res.hasEarth) {
      alerts.push({
        id: `socket_no_pe_${load.id}`,
        code: 'MISSING_PE_SOCKET',
        severity: 'critical',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-4-41 / NA 10118',
        title: `${load.t === 'socket' ? 'مأخذ كهربائي' : 'تجهيز منزلي'} غير مؤرّض (${compName(load)})`,
        locationLabel: `${compName(load)} — ${ZONE_LABELS[zone]}`,
        reason: `قطب التأريض (PE) في ${compName(load)} غير متصل بمسار التأريض القادم من المصدر/قضيب PE.`,
        hazard: 'أي عطل عزل داخل الأجهزة المعدنية (سخان ماء، غسالة، فرن، ثلاجة) يجعل هيكلها تحت توتر 230V.',
        fix: `مدّد موصل حماية PE (أخضر-أصفر) بمقطع لا يقل عن ${minWireGaugeForLoad(load.t)} mm² من قضيب التأريض PE إلى قطب PE في التجهيز.`,
        compIds: [load.id],
        wireIndices: [],
      });
    }

    if (isWetOrBath && !res.hasEarth && load.t !== 'socket') {
      alerts.push({
        id: `wet_no_pe_${load.id}`,
        code: 'WET_ZONE_NO_PE',
        severity: 'critical',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-7-701 (المناطق الرطبة والحمامات)',
        title: `تجهيز في ${ZONE_LABELS[zone]} دون موصل حماية PE`,
        locationLabel: compName(load),
        reason: 'المحيط المائي والرطب يضاعف خطورة التكهرب عند غياب التأريض والربط متساوي الجهد.',
        hazard: 'انخفاض مقاومة جسم الإنسان بالرطوبة يجعل الصدمة الكهربائية مميتة حتى عند جهود منخفضة.',
        fix: 'أوصل قطب PE بقضيب التأريض الرئيسي عبر سلك PE مع حماية تفاضلية DDR 30mA.',
        compIds: [load.id],
        wireIndices: [],
      });
    }

    if (zone === 'bathroom' && load.t === 'socket') {
      alerts.push({
        id: `bath_socket_${load.id}`,
        code: 'BATHROOM_SOCKET_ZONE',
        severity: 'warning',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-7-701 (أحجام الحمام 0-1-2)',
        title: `تنبيه موضع المأخذ داخل الحمام (${compName(load)})`,
        locationLabel: compName(load),
        reason: 'تُمنع المآخذ العادية داخل الأحجام 0 و1 و2 من الحمام وتُحصر في الحجم 3 الآمن مع DDR 30mA.',
        hazard: 'تطاير الماء أو البخار على المأخذ يسبب تماساً مباشراً أو صعقاً فورياً.',
        fix: 'انقل المأخذ خارج محيط الرش المائي (الحجم 3، على بُعد > 60cm) وتأكد من وجود DDR 30mA وتأريض PE.',
        compIds: [load.id],
        wireIndices: [],
      });
    }

    if (res.hasPhase && !res.hasNeutral) {
      alerts.push({
        id: `missing_n_${load.id}`,
        code: 'MISSING_NEUTRAL',
        severity: 'warning',
        enforcement: 'educational',
        standardRef: 'استمرارية الدارة أحادية الطور',
        title: `نسيان توصيل الحيادي (N) في ${compName(load)}`,
        locationLabel: compName(load),
        reason: 'وصل الطور إلى الجهاز لكن القطب الحيادي (N) لا يعود إلى المصدر أو قضيب N.',
        hazard: 'لن يعمل الجهاز لأن الدارة مفتوحة، كما قد يبدو السلك غير مضيء رغم وجود الجهد 230V على الطور.',
        fix: 'مدّد سلكاً أزرق (N) من قطب N في الجهاز إلى مخرج N في القاطع الفرعي MCB أو قضيب التوزيع N.',
        compIds: [load.id],
        wireIndices: [],
      });
    }
  }

  // 9) فحص زيادة الحمل وفصل القواطع
  for (const c of comps) {
    const res = analysis.compResults[c.id];
    if (res?.trippedBy === 'overload') {
      alerts.push({
        id: `overload_${c.id}`,
        code: 'OVERLOAD_TRIP',
        severity: 'critical',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-4-43',
        title: `فصل حراري بسبب زيادة الحمل على ${compName(c)}`,
        locationLabel: compName(c),
        reason: `تيار الأحمال المتصلة يتجاوز المعيار الاسمي للقاطع (${c.ratingA ?? 16}A).`,
        hazard: 'سخونة زائدة في القاطع والأسلاك قد تسبب تلف العزل ونشوب حريق.',
        fix: 'وزّع الأحمال على قواطع فرعية متعددة، أو اضبط معيار القاطع ومقطع السلك وفق الاستطاعة المطلوبة.',
        compIds: [c.id],
        wireIndices: [],
      });
    }
  }

  // 10) توافق مقطع الموصل (mm²) مع نوع الدائرة ومعيار القاطع (NA 10118)
  const mcbs = comps.filter((c) => c.t === 'mcb');
  wires.forEach((w, idx) => {
    const aId = wireCompId(w.a);
    const bId = wireCompId(w.b);
    const ca = aId ? m.get(aId) : undefined;
    const cb = bId ? m.get(bId) : undefined;

    // مآخذ 2P+T والتجهيزات المتخصصة (سخان، غسالة، مكيف ≥ 2.5mm²؛ فرن/موقد ≥ 6mm²)
    const loadComp =
      ca && (ca.t === 'socket' || isResDedicatedApplianceType(ca.t))
        ? ca
        : cb && (cb.t === 'socket' || isResDedicatedApplianceType(cb.t))
          ? cb
          : undefined;
    if (loadComp) {
      const reqGauge = minWireGaugeForLoad(loadComp.t);
      if (w.gauge < reqGauge) {
        const isOven = loadComp.t === 'oven';
        alerts.push({
          id: `socket_gauge_${w.id}`,
          code: isOven ? 'UNDERSIZED_OVEN_WIRE' : 'UNDERSIZED_SOCKET_WIRE',
          severity: 'critical',
          enforcement: 'mandatory',
          standardRef: 'NA 10118 / NA CEI 60364-5-52',
          title: `مقطع الموصل (${w.gauge}mm²) أصغر من المطلوب لـ ${compName(loadComp)} (المطلوب ≥ ${reqGauge}mm²)`,
          locationLabel: `سلك ${w.role} المتصل بـ ${compName(loadComp)}`,
          reason: isOven
            ? 'الفرن/الموقد الكهربائي (32A) يستهلك تياراً مرتفعاً يستوجب موصلات بمقطع 6mm² على الأقل.'
            : 'دوائر المآخذ والتجهيزات المتخصصة تتحمل تيارات تصل إلى 16A–20A ولا يكفيها مقطع أقل من 2.5mm².',
          hazard: 'ارتفاع حرارة الموصل وانصهار الغلاف العازل مع خطر اندلاع حريق خلف الجدار.',
          fix: `ارفع مقطع الموصلات المغذية للتجهيز (L و N و PE) إلى ${reqGauge} mm² على الأقل.`,
          compIds: [loadComp.id],
          wireIndices: [idx],
        });
      }
    }

    // فحص تناسق معيار MCB مع مقطع السلك الخارج منه
    const mcb = ca?.t === 'mcb' ? ca : cb?.t === 'mcb' ? cb : undefined;
    if (mcb) {
      const rating = mcb.ratingA ?? 16;
      const maxAllowed = MAX_BREAKER_FOR_GAUGE[w.gauge];
      if (rating > maxAllowed) {
        alerts.push({
          id: `breaker_gauge_${w.id}_${mcb.id}`,
          code: 'BREAKER_EXCEEDS_WIRE_GAUGE',
          severity: 'critical',
          enforcement: 'mandatory',
          standardRef: 'NA CEI 60364-4-43 / NA 10118',
          title: `معيار القاطع (${rating}A) غير متناسب مع مقطع السلك (${w.gauge}mm²)`,
          locationLabel: `${compName(mcb)} ← سلك ${w.role} (${w.gauge}mm²)`,
          reason: `مقطع ${w.gauge}mm² يتحمل قاطعاً بحد أقصى ${maxAllowed}A، بينما القاطع مضبوط على ${rating}A.`,
          hazard: 'قد ترتفع حرارة السلك ويحترق قبل أن يصل التيار إلى عتبة فصل القاطع.',
          fix: `خفّض معيار القاطع إلى ≤ ${maxAllowed}A أو استعمل سلكاً بمقطع أكبر متوافق مع ${rating}A.`,
          compIds: [mcb.id],
          wireIndices: [idx],
        });
      }
    }
  });

  // 11) فحص تغذية ملف المرحل النبضي والمؤقت الزمني (A2 / N / L_IN)
  for (const r of comps.filter((c) => c.t === 'teleruptor' || c.t === 'timer_stair')) {
    const sim = analysis.compResults[r.id];
    const hasAttachedWire = wires.some(
      (w) => wireCompId(w.a) === r.id || wireCompId(w.b) === r.id,
    );
    if (analysis.topology.hasSupply && hasAttachedWire && !sim?.hasNeutral) {
      alerts.push({
        id: `relay_neutral_${r.id}`,
        code: 'MISSING_RELAY_NEUTRAL',
        severity: 'warning',
        enforcement: 'mandatory',
        standardRef: 'NA CEI 60364-5-53 (أجهزة التحكم الكهرومغناطيسية)',
        title: `غياب الحيادي (N) عن ملف ${compName(r)}`,
        locationLabel: compName(r),
        reason:
          r.t === 'teleruptor'
            ? 'القطب A2 في المرحل النبضي غير موصول بالموصل الحيادي (N).'
            : 'القطب N في المؤقت الزمني للسلالم غير موصول بالموصل الحيادي (N).',
        hazard: 'لن ينغلق ملف التحكم عند ضغط الأزرار الضاغطة ولن تعمل دارة إنارة الممر أو السلم.',
        fix: `وصّل قطب ${r.t === 'teleruptor' ? 'A2' : 'N'} بالموصل الحيادي الأزرق (N) القادم من مخرج القاطع الفرعي MCB.`,
        compIds: [r.id],
        wireIndices: [],
      });
    }
  }

  // 12) غياب القاطع الفرعي MCB عند وجود أحمال مغذاة من المصدر
  if (analysis.topology.hasSupply && loads.some((l) => analysis.compResults[l.id].hasPhase) && mcbs.length === 0) {
    alerts.push({
      id: 'missing_mcb',
      code: 'MISSING_MCB',
      severity: 'warning',
      enforcement: 'mandatory',
      standardRef: 'NA CEI 60364-4-43',
      title: 'غياب قاطع فرعي (MCB) لحماية الدائرة من زيادة التيار والقِصر',
      locationLabel: 'لوحة التوزيع',
      reason: 'الدائرة مغذاة دون وجود قاطع آلي فرعي مخصص للإنارة (10A/16A) أو المآخذ (16A/20A) أو الأحمال الثقيلة (32A).',
      hazard: 'لا توجد حماية حرارية/مغناطيسية انتقائية لدائرة الغرفة أو المأخذ.',
      fix: 'أدرج قاطعاً آلياً فرعياً MCB (10A للإنارة، 20A للمآخذ/الغسالة/السخان، 32A للفرن) بعد القاطع التفاضلي.',
      compIds: [],
      wireIndices: [],
    });
  }

  // 12) تعارض دور السلك مع القطب (إرشاد تعليمي / خطأ قطبية)
  for (const rw of analysis.topology.roleWarnings) {
    const w = wires[rw.wireIndex];
    alerts.push({
      id: `role_warn_${rw.wireId}`,
      code: 'ROLE_MISMATCH',
      severity: 'warning',
      enforcement: 'educational',
      standardRef: 'الترميز اللوني المعياري L / N / PE / SW',
      title: 'عدم تطابق نوع الموصل مع القطب الموصول به',
      locationLabel: `سلك ${CONDUCTOR_META[w.role].short} (${w.gauge}mm²)`,
      reason: rw.message,
      hazard: 'يُربك تتبع الدارات أثناء الصيانة وقد يسبب خلطاً بين الطور والحيادي أو التأريض.',
      fix: 'حدّد السلك وغير نوعه من لوحة الخصائص ليتطابق مع وظيفة القطب (L أحمر/بني، N أزرق، PE أخضر-أصفر، SW برتقالي).',
      compIds: [],
      wireIndices: [rw.wireIndex],
    });
  }

  // 13) أقطاب أو أطراف أسلاك غير مكتملة الربط
  if (analysis.topology.looseTerminals.length > 0 || analysis.topology.danglingWires > 0) {
    const looseCompIds = Array.from(
      new Set(analysis.topology.looseTerminals.map((k) => k.split('.')[0])),
    );
    alerts.push({
      id: 'incomplete_wiring',
      code: 'INCOMPLETE_WIRING',
      severity: 'info',
      enforcement: 'educational',
      standardRef: 'اكتمال التمديد الكهربائي',
      title: `أقطاب أو أطراف أسلاك غير موصولة (${analysis.topology.looseTerminals.length} قطب، ${analysis.topology.danglingWires} طرف حر)`,
      locationLabel: 'نقاط التوصيل غير المكتملة',
      reason: 'بعض أقطاب العناصر أو نهايات الأسلاك لا تزال حرة ولم تُثبّت بعد.',
      hazard: 'تبقى الدارة مفتوحة أو غير محمية حتى إتمام جميع التوصيلات المطلوبة.',
      fix: 'أكمل توصيل الأقطاب المتبقية (وخاصة قطب PE للتأريض وقطب N للحيادي).',
      compIds: looseCompIds,
      wireIndices: [],
    });
  }

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;
  const infoCount = alerts.filter((a) => a.severity === 'info').length;

  const penalty = criticalCount * 28 + warningCount * 12 + infoCount * 4;
  const scorePct = Math.max(0, Math.min(100, 100 - penalty));
  const verdict: SafetyEvaluation['verdict'] =
    criticalCount > 0 ? 'danger' : warningCount > 0 ? 'warning' : 'compliant';

  const highlightCompIds = Array.from(new Set(alerts.flatMap((a) => a.compIds)));
  const highlightWireIndices = Array.from(new Set(alerts.flatMap((a) => a.wireIndices)));

  return {
    alerts,
    criticalCount,
    warningCount,
    infoCount,
    scorePct,
    verdict,
    highlightCompIds,
    highlightWireIndices,
    disclaimer: RESIDENTIAL_DISCLAIMER,
  };
}
