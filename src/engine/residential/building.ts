import { defaultLoadPowerW, isResLoadType, RES_CATALOG } from './catalog';
import { resMapOf } from './geometry';
import { MAINS_VOLTAGE_V, type ResAnalysisResult } from './analyzer';
import type { SafetyEvaluation } from './safetyRules';
import type { ResComp, ResEnd, ResRoomId, ResWire, WireGauge } from './types';

export interface ResRoomMeta {
  id: ResRoomId;
  label: string;
  shortLabel: string;
  icon: string;
  colorHex: string;
  colorNum: number;
}

export const RES_ROOM_ORDER: readonly ResRoomId[] = [
  'board',
  'sub_board',
  'salon',
  'corridor',
  'kitchen',
  'bedroom',
  'bathroom',
];

export const RES_ROOM_META: Record<ResRoomId, ResRoomMeta> = {
  board: { id: 'board', label: 'لوحة التوزيع الرئيسية', shortLabel: 'لوحة التوزيع', icon: '⚡', colorHex: '#4f46e5', colorNum: 0x4f46e5 },
  sub_board: { id: 'sub_board', label: 'اللوحة الفرعية', shortLabel: 'لوحة فرعية', icon: '🔌', colorHex: '#7c3aed', colorNum: 0x7c3aed },
  salon: { id: 'salon', label: 'الصالون / غرفة المعيشة', shortLabel: 'الصالون', icon: '🛋️', colorHex: '#0284c7', colorNum: 0x0284c7 },
  corridor: { id: 'corridor', label: 'الرواق والمدخل', shortLabel: 'الرواق', icon: '🚪', colorHex: '#0d9488', colorNum: 0x0d9488 },
  kitchen: { id: 'kitchen', label: 'المطبخ (منطقة رطبة)', shortLabel: 'المطبخ', icon: '🍳', colorHex: '#d97706', colorNum: 0xd97706 },
  bedroom: { id: 'bedroom', label: 'غرفة النوم', shortLabel: 'غرفة النوم', icon: '🛏️', colorHex: '#2563eb', colorNum: 0x2563eb },
  bathroom: { id: 'bathroom', label: 'الحمام (محيط مائي)', shortLabel: 'الحمام', icon: '🚿', colorHex: '#dc2626', colorNum: 0xdc2626 },
};

export function inferComponentRoom(c: ResComp): ResRoomId {
  if (c.room) return c.room;
  if (
    c.t === 'supply' ||
    c.t === 'main_breaker' ||
    c.t === 'rcd' ||
    c.t === 'mcb' ||
    c.t === 'n_bar' ||
    c.t === 'pe_bar'
  ) {
    return 'board';
  }
  if (c.zone === 'bathroom') return 'bathroom';
  if (c.zone === 'wet') return 'kitchen';
  return 'salon';
}

export interface RoomScheduleRow {
  roomId: ResRoomId;
  label: string;
  icon: string;
  colorHex: string;
  componentCount: number;
  lampCount: number;
  socketCount: number;
  installedPowerW: number;
  activePowerW: number;
  activeCurrentA: number;
  allEarthed: boolean;
  hasCriticalAlert: boolean;
}

export function computeRoomSchedule(
  comps: readonly ResComp[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
): RoomScheduleRow[] {
  const critIds = new Set(
    safety.alerts.filter((a) => a.severity === 'critical').flatMap((a) => a.compIds),
  );

  const grouped = new Map<ResRoomId, ResComp[]>();
  for (const c of comps) {
    const r = inferComponentRoom(c);
    const list = grouped.get(r);
    if (list) list.push(c);
    else grouped.set(r, [c]);
  }

  const rows: RoomScheduleRow[] = [];
  for (const roomId of RES_ROOM_ORDER) {
    const list = grouped.get(roomId);
    if (!list || list.length === 0) continue;
    const meta = RES_ROOM_META[roomId];
    const loads = list.filter((c) => isResLoadType(c.t));
    const installedPowerW = loads.reduce(
      (sum, c) => sum + (c.powerW ?? defaultLoadPowerW(c.t)),
      0,
    );
    const activePowerW = loads.reduce((sum, c) => sum + (analysis.compResults[c.id]?.powerW ?? 0), 0);
    const activeCurrentA = activePowerW / MAINS_VOLTAGE_V;
    const allEarthed = loads.length === 0 || loads.every((c) => analysis.compResults[c.id]?.hasEarth);
    const hasCriticalAlert = list.some((c) => critIds.has(c.id));

    rows.push({
      roomId,
      label: meta.label,
      icon: meta.icon,
      colorHex: meta.colorHex,
      componentCount: list.length,
      lampCount: list.filter((c) => c.t === 'lamp').length,
      socketCount: list.filter((c) => c.t === 'socket').length,
      installedPowerW,
      activePowerW,
      activeCurrentA,
      allEarthed,
      hasCriticalAlert,
    });
  }
  return rows;
}

export interface ApartmentPreset {
  id: string;
  title: string;
  subtitle: string;
  standardRef: string;
  comps: ResComp[];
  wires: ResWire[];
}

export const APARTMENT_PRESETS: readonly ApartmentPreset[] = [
  {
    id: 'apt-f3-standard',
    title: 'شقة F3 قياسية (4 دوائر غرفية)',
    subtitle: 'لوحة توزيع رئيسية، إنارة الصالون، ذهاب وإياب للرواق، مطبخ رطب وغرفة نوم مؤرضة.',
    standardRef: 'NA CEI 60364 / NA 10118',
    comps: [
      { id: 'c1', t: 'supply', x: 75, y: 275, r: 0, label: 'تغذية الشقة 230V', zone: 'dry', room: 'board' },
      { id: 'c2', t: 'main_breaker', x: 200, y: 275, r: 0, on: true, ratingA: 32, label: 'AGCP', zone: 'dry', room: 'board' },
      { id: 'c3', t: 'rcd', x: 325, y: 275, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry', room: 'board' },
      { id: 'c4', t: 'n_bar', x: 325, y: 400, r: 0, label: 'قضيب N', zone: 'dry', room: 'board' },
      { id: 'c5', t: 'pe_bar', x: 325, y: 525, r: 0, label: 'قضيب PE', zone: 'dry', room: 'board' },
      { id: 'c6', t: 'mcb', x: 475, y: 125, r: 0, on: true, ratingA: 10, label: 'Q1 صالون', zone: 'dry', room: 'board' },
      { id: 'c7', t: 'mcb', x: 475, y: 275, r: 0, on: true, ratingA: 10, label: 'Q2 رواق', zone: 'dry', room: 'board' },
      { id: 'c8', t: 'mcb', x: 475, y: 450, r: 0, on: true, ratingA: 20, label: 'Q3 مآخذ', zone: 'dry', room: 'board' },
      { id: 'c9', t: 'switch_1way', x: 650, y: 125, r: 0, on: true, label: 'S1', zone: 'dry', room: 'salon' },
      { id: 'c10', t: 'lamp', x: 875, y: 125, r: 0, powerW: 100, label: 'H_SAL', zone: 'dry', room: 'salon' },
      { id: 'c11', t: 'switch_2way', x: 625, y: 275, r: 0, way: 'A', label: 'S_A', zone: 'dry', room: 'corridor' },
      { id: 'c12', t: 'switch_2way', x: 775, y: 275, r: 180, way: 'A', label: 'S_B', zone: 'dry', room: 'corridor' },
      { id: 'c13', t: 'lamp', x: 925, y: 275, r: 0, powerW: 60, label: 'H_COR', zone: 'dry', room: 'corridor' },
      { id: 'c14', t: 'socket', x: 685, y: 450, r: 0, powerW: 2000, label: 'P_KITCH', zone: 'wet', room: 'kitchen' },
      { id: 'c15', t: 'socket', x: 910, y: 450, r: 0, powerW: 500, label: 'P_BED', zone: 'dry', room: 'bedroom' },
    ],
    wires: [
      { id: 'w1', a: 'c1.L', b: 'c2.L_IN', role: 'L', gauge: 10 },
      { id: 'w2', a: 'c1.N', b: 'c2.N_IN', role: 'N', gauge: 10 },
      { id: 'w3', a: 'c1.PE', b: 'c5.PE1', role: 'PE', gauge: 6, corner: 'vh' },
      { id: 'w4', a: 'c2.L_OUT', b: 'c3.L_IN', role: 'L', gauge: 6 },
      { id: 'w5', a: 'c2.N_OUT', b: 'c3.N_IN', role: 'N', gauge: 6 },
      { id: 'w6', a: 'c3.L_OUT', b: 'c6.L_IN', role: 'L', gauge: 4, corner: 'hv' },
      { id: 'w7', a: 'c3.L_OUT', b: 'c7.L_IN', role: 'L', gauge: 4 },
      { id: 'w8', a: 'c3.L_OUT', b: 'c8.L_IN', role: 'L', gauge: 4, corner: 'vh' },
      { id: 'w9', a: 'c3.N_OUT', b: 'c4.N1', role: 'N', gauge: 6, corner: 'vh' },
      { id: 'w10', a: 'c4.N2', b: 'c6.N_IN', role: 'N', gauge: 4, corner: 'hv' },
      { id: 'w11', a: 'c4.N3', b: 'c7.N_IN', role: 'N', gauge: 4, corner: 'hv' },
      { id: 'w12', a: 'c4.N4', b: 'c8.N_IN', role: 'N', gauge: 4, corner: 'hv' },
      { id: 'w13', a: 'c6.L_OUT', b: 'c9.COM', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'w14', a: 'c9.L1', b: 'c10.L', role: 'SW', gauge: 1.5, corner: 'hv' },
      { id: 'w15', a: 'c6.N_OUT', b: 'c10.N', role: 'N', gauge: 1.5, corner: 'hv' },
      { id: 'w16', a: 'c5.PE2', b: 'c10.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
      { id: 'w17', a: 'c7.L_OUT', b: 'c11.COM', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'w18', a: 'c11.L1', b: 'c12.L1', role: 'SW', gauge: 1.5 },
      { id: 'w19', a: 'c11.L2', b: 'c12.L2', role: 'SW', gauge: 1.5 },
      { id: 'w20', a: 'c12.COM', b: 'c13.L', role: 'SW', gauge: 1.5, corner: 'hv' },
      { id: 'w21', a: 'c7.N_OUT', b: 'c13.N', role: 'N', gauge: 1.5, corner: 'hv' },
      { id: 'w22', a: 'c5.PE3', b: 'c13.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
      { id: 'w23', a: 'c8.L_OUT', b: 'c14.L', role: 'L', gauge: 2.5, corner: 'hv' },
      { id: 'w24', a: 'c8.N_OUT', b: 'c14.N', role: 'N', gauge: 2.5, corner: 'hv' },
      { id: 'w25', a: 'c8.L_OUT', b: 'c15.L', role: 'L', gauge: 2.5, corner: 'hv' },
      { id: 'w26', a: 'c8.N_OUT', b: 'c15.N', role: 'N', gauge: 2.5, corner: 'hv' },
      { id: 'w27', a: 'c5.PE4', b: 'c14.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
      { id: 'w28', a: 'c5.PE4', b: 'c15.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
    ],
  },
  {
    id: 'apt-subpanel',
    title: 'شقة + لوحة فرعية للمطبخ (Sous-tableau)',
    subtitle: 'تفريع من اللوحة الرئيسية بموصل 6mm² نحو لوحة فرعية بحماية تفاضلية مستقلة للمطبخ.',
    standardRef: 'NA CEI 60364-5-53',
    comps: [
      { id: 'c1', t: 'supply', x: 75, y: 250, r: 0, label: 'تغذية 230V', zone: 'dry', room: 'board' },
      { id: 'c2', t: 'main_breaker', x: 200, y: 250, r: 0, on: true, ratingA: 32, label: 'AGCP', zone: 'dry', room: 'board' },
      { id: 'c3', t: 'rcd', x: 350, y: 150, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR رئيسي', zone: 'dry', room: 'board' },
      { id: 'c4', t: 'mcb', x: 500, y: 150, r: 0, on: true, ratingA: 10, label: 'Q1 صالون', zone: 'dry', room: 'board' },
      { id: 'c5', t: 'switch_1way', x: 675, y: 125, r: 0, on: true, label: 'S1', zone: 'dry', room: 'salon' },
      { id: 'c6', t: 'lamp', x: 875, y: 150, r: 0, powerW: 100, label: 'H_SAL', zone: 'dry', room: 'salon' },
      { id: 'c7', t: 'rcd', x: 425, y: 375, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR فرعي', zone: 'dry', room: 'sub_board' },
      { id: 'c8', t: 'mcb', x: 600, y: 375, r: 0, on: true, ratingA: 20, label: 'Q_SUB غسالة', zone: 'dry', room: 'sub_board' },
      { id: 'c9', t: 'socket', x: 850, y: 375, r: 0, powerW: 3500, label: 'P_WASH', zone: 'wet', room: 'kitchen' },
      { id: 'c10', t: 'pe_bar', x: 350, y: 500, r: 0, label: 'قضيب PE', zone: 'dry', room: 'board' },
    ],
    wires: [
      { id: 'w1', a: 'c1.L', b: 'c2.L_IN', role: 'L', gauge: 10 },
      { id: 'w2', a: 'c1.N', b: 'c2.N_IN', role: 'N', gauge: 10 },
      { id: 'w3', a: 'c1.PE', b: 'c10.PE1', role: 'PE', gauge: 6, corner: 'vh' },
      { id: 'w4', a: 'c2.L_OUT', b: 'c3.L_IN', role: 'L', gauge: 6, corner: 'hv' },
      { id: 'w5', a: 'c2.N_OUT', b: 'c3.N_IN', role: 'N', gauge: 6, corner: 'hv' },
      { id: 'w6', a: 'c3.L_OUT', b: 'c4.L_IN', role: 'L', gauge: 4 },
      { id: 'w7', a: 'c3.N_OUT', b: 'c4.N_IN', role: 'N', gauge: 4 },
      { id: 'w8', a: 'c4.L_OUT', b: 'c5.COM', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'w9', a: 'c5.L1', b: 'c6.L', role: 'SW', gauge: 1.5, corner: 'hv' },
      { id: 'w10', a: 'c4.N_OUT', b: 'c6.N', role: 'N', gauge: 1.5, corner: 'hv' },
      { id: 'w11', a: 'c10.PE3', b: 'c6.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
      { id: 'w12', a: 'c2.L_OUT', b: 'c7.L_IN', role: 'L', gauge: 6, corner: 'vh' },
      { id: 'w13', a: 'c2.N_OUT', b: 'c7.N_IN', role: 'N', gauge: 6, corner: 'vh' },
      { id: 'w14', a: 'c7.L_OUT', b: 'c8.L_IN', role: 'L', gauge: 4 },
      { id: 'w15', a: 'c7.N_OUT', b: 'c8.N_IN', role: 'N', gauge: 4 },
      { id: 'w16', a: 'c8.L_OUT', b: 'c9.L', role: 'L', gauge: 4 },
      { id: 'w17', a: 'c8.N_OUT', b: 'c9.N', role: 'N', gauge: 4 },
      { id: 'w18', a: 'c10.PE4', b: 'c9.PE', role: 'PE', gauge: 4, corner: 'hv' },
    ],
  },
  {
    id: 'apt-fault-lab',
    title: 'تشخيص أعطال شقة (3 أخطاء تركيبية)',
    subtitle: 'مختبر فحص واستكشاف أخطاء شائعة في الحمام والمطبخ وغرفة المعيشة.',
    standardRef: 'مختبر تدقيق السلامة',
    comps: [
      { id: 'c1', t: 'supply', x: 75, y: 275, r: 0, label: 'تغذية 230V', zone: 'dry', room: 'board' },
      { id: 'c2', t: 'main_breaker', x: 200, y: 275, r: 0, on: true, ratingA: 32, label: 'AGCP', zone: 'dry', room: 'board' },
      { id: 'c3', t: 'rcd', x: 325, y: 275, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry', room: 'board' },
      { id: 'c4', t: 'mcb', x: 475, y: 150, r: 0, on: true, ratingA: 10, label: 'Q1 حمام', zone: 'dry', room: 'board' },
      { id: 'c5', t: 'mcb', x: 475, y: 375, r: 0, on: true, ratingA: 10, label: 'Q2 مطبخ', zone: 'dry', room: 'board' },
      { id: 'c6', t: 'switch_1way', x: 675, y: 150, r: 0, on: false, label: 'S_BATH', zone: 'bathroom', room: 'bathroom' },
      { id: 'c7', t: 'lamp', x: 875, y: 150, r: 0, powerW: 40, label: 'H_BATH', zone: 'bathroom', room: 'bathroom' },
      { id: 'c8', t: 'socket', x: 850, y: 375, r: 0, powerW: 2500, label: 'P_KITCH', zone: 'wet', room: 'kitchen' },
      { id: 'c9', t: 'pe_bar', x: 325, y: 475, r: 0, label: 'قضيب PE', zone: 'dry', room: 'board' },
    ],
    wires: [
      { id: 'w1', a: 'c1.L', b: 'c2.L_IN', role: 'L', gauge: 10 },
      { id: 'w2', a: 'c1.N', b: 'c2.N_IN', role: 'N', gauge: 10 },
      { id: 'w3', a: 'c1.PE', b: 'c9.PE1', role: 'PE', gauge: 6, corner: 'vh' },
      { id: 'w4', a: 'c2.L_OUT', b: 'c3.L_IN', role: 'L', gauge: 6 },
      { id: 'w5', a: 'c2.N_OUT', b: 'c3.N_IN', role: 'N', gauge: 6 },
      { id: 'w6', a: 'c3.L_OUT', b: 'c4.L_IN', role: 'L', gauge: 4, corner: 'hv' },
      { id: 'w7', a: 'c3.N_OUT', b: 'c4.N_IN', role: 'N', gauge: 4, corner: 'hv' },
      { id: 'w8', a: 'c3.L_OUT', b: 'c5.L_IN', role: 'L', gauge: 4, corner: 'vh' },
      { id: 'w9', a: 'c3.N_OUT', b: 'c5.N_IN', role: 'N', gauge: 4, corner: 'vh' },
      // خطأ 1: القاطعة في الحمام تقطع الحيادي N بدل الطور!
      { id: 'w10', a: 'c4.L_OUT', b: 'c7.L', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'w11', a: 'c4.N_OUT', b: 'c6.COM', role: 'N', gauge: 1.5, corner: 'hv' },
      { id: 'w12', a: 'c6.L1', b: 'c7.N', role: 'N', gauge: 1.5, corner: 'hv' },
      // خطأ 2 و 3: مأخذ المطبخ بدون PE ومغذي بسلك 1.5mm² مع قاطع 10A لحمل 2500W!
      { id: 'w13', a: 'c5.L_OUT', b: 'c8.L', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'w14', a: 'c5.N_OUT', b: 'c8.N', role: 'N', gauge: 1.5, corner: 'hv' },
    ],
  },
];

export function getApartmentPresetById(id: string): ApartmentPreset {
  return APARTMENT_PRESETS.find((p) => p.id === id) ?? APARTMENT_PRESETS[0];
}

// ---------- العمود الصاعد للعمارة (Building Riser / Colonne Montante) ----------

export interface BuildingRiserConfig {
  floors: number;
  aptsPerFloor: number;
  neighborTariffA: 15 | 30 | 45;
  commonServicesW: number;
  riserLengthM: number;
  buildingMainBreakerA: 63 | 100 | 125 | 160 | 250;
  buildingRcdMa: 300 | 500;
}

export const DEFAULT_RISER_CONFIG: BuildingRiserConfig = {
  floors: 4,
  aptsPerFloor: 2,
  neighborTariffA: 30,
  commonServicesW: 3200,
  riserLengthM: 28,
  buildingMainBreakerA: 125,
  buildingRcdMa: 300,
};

export interface RiserApartmentUnit {
  id: string;
  floor: number;
  label: string;
  isActiveDesign: boolean;
  contractA: number;
  powerW: number;
  currentA: number;
  overloaded: boolean;
}

export interface RiserFloorRow {
  floor: number;
  apartments: RiserApartmentUnit[];
  floorSubtotalW: number;
}

export interface RiserAuditNote {
  id: string;
  severity: 'critical' | 'warning' | 'ok';
  title: string;
  detail: string;
}

export interface BuildingRiserAnalysis {
  totalApartments: number;
  diversityFactorKs: number;
  installedPowerW: number;
  designDemandW: number;
  designCurrentA: number;
  activeAptPowerW: number;
  activeAptCurrentA: number;
  activeAptContractA: number;
  recommendedMainBreakerA: number;
  recommendedRiserGaugeMm2: 16 | 25 | 35 | 50 | 70;
  recommendedTapGaugeMm2: WireGauge;
  voltageDropPct: number;
  floorsList: RiserFloorRow[];
  auditNotes: RiserAuditNote[];
  verdict: 'danger' | 'warning' | 'compliant';
}

/** معامل التزامن (Simultaneity / Diversity factor ks) لتغذية العمارات السكنية وفق IEC 60364 / NF C 14-100 */
export function computeDiversityFactor(apartmentCount: number): number {
  if (apartmentCount <= 1) return 1.0;
  if (apartmentCount <= 4) return 0.9;
  if (apartmentCount <= 9) return 0.78;
  if (apartmentCount <= 14) return 0.63;
  if (apartmentCount <= 19) return 0.53;
  return 0.46;
}

const RISER_GAUGES = [16, 25, 35, 50, 70] as const;
const RISER_AMPACITY: Record<(typeof RISER_GAUGES)[number], number> = {
  16: 80,
  25: 101,
  35: 125,
  50: 151,
  70: 192,
};

const STANDARD_BREAKERS = [63, 100, 125, 160, 250] as const;

export function analyzeBuildingRiser(
  config: BuildingRiserConfig,
  comps: readonly ResComp[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
): BuildingRiserAnalysis {
  const floors = Math.max(1, Math.min(8, Math.round(config.floors)));
  const aptsPerFloor = Math.max(1, Math.min(4, Math.round(config.aptsPerFloor)));
  const totalApartments = floors * aptsPerFloor;
  const diversityFactorKs = computeDiversityFactor(totalApartments);

  const aptMain = comps.find((c) => c.t === 'main_breaker');
  const activeAptContractA = aptMain?.ratingA ?? 32;
  const loadsInstalledW = comps
    .filter((c) => c.t === 'lamp' || c.t === 'socket')
    .reduce((sum, c) => sum + (c.powerW ?? (c.t === 'lamp' ? 60 : 2000)), 0);
  const activeAptPowerW = analysis.totalPowerW > 0 ? analysis.totalPowerW : loadsInstalledW;
  const activeAptCurrentA = activeAptPowerW / MAINS_VOLTAGE_V;

  // استطاعة الجيران النموذجية (40% حمل وسطي فعلي أو حسب التعرفة، مع معامل التزامن)
  const neighborContractW = config.neighborTariffA * MAINS_VOLTAGE_V;
  const activeAptInstalledW = Math.max(activeAptContractA * MAINS_VOLTAGE_V, activeAptPowerW);
  const installedPowerW =
    activeAptInstalledW + (totalApartments - 1) * neighborContractW + config.commonServicesW;

  const neighborAvgDemandW = neighborContractW * 0.55;
  const designDemandW =
    diversityFactorKs * (activeAptPowerW + (totalApartments - 1) * neighborAvgDemandW) +
    config.commonServicesW;
  const designCurrentA = designDemandW / MAINS_VOLTAGE_V;

  const recommendedMainBreakerA =
    STANDARD_BREAKERS.find((r) => r >= designCurrentA) ?? 250;

  // حساب مقطع العمود الصاعد وهبوط التوتر (ΔU% ≤ 2%)
  const rhoCopper = 0.0225; // Ω·mm²/m عند حرارة التشغيل
  const recommendedRiserGaugeMm2 =
    RISER_GAUGES.find((g) => {
      const ampOk = RISER_AMPACITY[g] >= Math.max(designCurrentA, config.buildingMainBreakerA * 0.9);
      const drop = ((2 * rhoCopper * config.riserLengthM * designCurrentA) / (g * MAINS_VOLTAGE_V)) * 100;
      return ampOk && drop <= 2.0;
    }) ?? 70;

  const voltageDropPct =
    ((2 * rhoCopper * config.riserLengthM * designCurrentA) /
      (recommendedRiserGaugeMm2 * MAINS_VOLTAGE_V)) *
    100;

  const recommendedTapGaugeMm2: WireGauge = activeAptContractA >= 40 ? 10 : 6;

  // بناء الطوابق والشقق (الطابق 1 الشقة 1 = الشقة قيد المحاكاة الحية)
  const floorsList: RiserFloorRow[] = [];
  for (let f = floors; f >= 1; f--) {
    const apartments: RiserApartmentUnit[] = [];
    let floorSubtotalW = 0;
    for (let u = 1; u <= aptsPerFloor; u++) {
      const isActiveDesign = f === 1 && u === 1;
      const contractA = isActiveDesign ? activeAptContractA : config.neighborTariffA;
      const powerW = isActiveDesign ? activeAptPowerW : Math.round(neighborAvgDemandW);
      const currentA = powerW / MAINS_VOLTAGE_V;
      const overloaded = currentA > contractA;
      floorSubtotalW += powerW;
      apartments.push({
        id: `F${f}-A${u}`,
        floor: f,
        label: isActiveDesign ? `شقة ${f}.${u} (قيد التصميم)` : `شقة ${f}.${u}`,
        isActiveDesign,
        contractA,
        powerW,
        currentA,
        overloaded,
      });
    }
    floorsList.push({ floor: f, apartments, floorSubtotalW });
  }

  const auditNotes: RiserAuditNote[] = [];

  if (designCurrentA > config.buildingMainBreakerA) {
    auditNotes.push({
      id: 'riser_overload',
      severity: 'critical',
      title: `تيار العمارة المتوقع (${designCurrentA.toFixed(1)}A) يتجاوز القاطع الرئيسي (${config.buildingMainBreakerA}A)`,
      detail: `ارفع معيار القاطع الرئيسي للعمارة إلى ≥ ${recommendedMainBreakerA}A أو خفّض التعرفة التعاقدية للشقق.`,
    });
  }

  if (activeAptCurrentA > activeAptContractA) {
    auditNotes.push({
      id: 'apt_exceeds_agcp',
      severity: 'critical',
      title: `حمل الشقة (${activeAptCurrentA.toFixed(1)}A) يتجاوز قاطعها الرئيسي (${activeAptContractA}A)`,
      detail: 'قم بزيادة معيار AGCP للشقة أو توزيع الأحمال الثقيلة لتفادي الفصل الكلي للشقة.',
    });
  }

  if (config.buildingMainBreakerA < activeAptContractA * 1.6) {
    auditNotes.push({
      id: 'selectivity_margin',
      severity: 'warning',
      title: 'ضعف هامش الانتقائية الأمبيرية بين العمود الصاعد والشقة',
      detail: `يفضل أن يكون القاطع الرئيسي للعمارة ≥ 1.6× قاطع الشقة (≥ ${Math.ceil(activeAptContractA * 1.6)}A) لضمان عدم فصل العمارة عند عطل شقة واحدة.`,
    });
  }

  if (safety.criticalCount > 0) {
    auditNotes.push({
      id: 'apt_safety_faults',
      severity: 'warning',
      title: `توجد ${safety.criticalCount} تنبيهات سلامة حرجة داخل الشقة قيد التصميم`,
      detail: 'عالج أخطاء التوصيل والتأريض في مخطط الشقة لضمان عزل الانتقائية وحماية السكان.',
    });
  }

  if (voltageDropPct > 2.0) {
    auditNotes.push({
      id: 'vdrop_high',
      severity: 'warning',
      title: `هبوط التوتر على العمود الصاعد (${voltageDropPct.toFixed(2)}%) يتجاوز 2%`,
      detail: 'حتى مع مقطع 70mm²، طول العمود أو التيار مرتفع؛ يُنصح بتغذية صاعدة مزدوجة أو تقليل الطول.',
    });
  }

  if (auditNotes.length === 0) {
    auditNotes.push({
      id: 'riser_ok',
      severity: 'ok',
      title: 'تناسق سليم للعمود الصاعد والانتقائية',
      detail: `معامل التزامن ks=${diversityFactorKs.toFixed(2)}، مقطع العمود ${recommendedRiserGaugeMm2}mm²، وهبوط التوتر ${voltageDropPct.toFixed(2)}% ضمن المعايير.`,
    });
  }

  const verdict: BuildingRiserAnalysis['verdict'] = auditNotes.some((n) => n.severity === 'critical')
    ? 'danger'
    : auditNotes.some((n) => n.severity === 'warning')
      ? 'warning'
      : 'compliant';

  return {
    totalApartments,
    diversityFactorKs,
    installedPowerW,
    designDemandW,
    designCurrentA,
    activeAptPowerW,
    activeAptCurrentA,
    activeAptContractA,
    recommendedMainBreakerA,
    recommendedRiserGaugeMm2,
    recommendedTapGaugeMm2,
    voltageDropPct,
    floorsList,
    auditNotes,
    verdict,
  };
}

export function getWireRoomFootprint(
  comps: readonly ResComp[],
): { roomId: ResRoomId; x1: number; y1: number; x2: number; y2: number; meta: ResRoomMeta }[] {
  const m = resMapOf(comps as ResComp[]);
  const grouped = new Map<ResRoomId, { x1: number; y1: number; x2: number; y2: number }>();

  for (const c of comps) {
    if (!c.room) continue;
    const spec = RES_CATALOG[c.t];
    const hw = spec.width / 2 + 28;
    const hb = spec.height / 2 + 24;
    const ht = spec.height / 2 + 52;
    const cur = grouped.get(c.room);
    if (!cur) {
      grouped.set(c.room, { x1: c.x - hw, y1: c.y - ht, x2: c.x + hw, y2: c.y + hb });
    } else {
      cur.x1 = Math.min(cur.x1, c.x - hw);
      cur.y1 = Math.min(cur.y1, c.y - ht);
      cur.x2 = Math.max(cur.x2, c.x + hw);
      cur.y2 = Math.max(cur.y2, c.y + hb);
    }
  }

  void m;
  return Array.from(grouped.entries()).map(([roomId, box]) => ({
    roomId,
    ...box,
    meta: RES_ROOM_META[roomId],
  }));
}

export function describeEndRoom(end: ResEnd, comps: readonly ResComp[]): ResRoomId | null {
  if (Array.isArray(end)) return null;
  const dot = end.indexOf('.');
  if (dot === -1) return null;
  const c = comps.find((item) => item.id === end.slice(0, dot));
  return c ? inferComponentRoom(c) : null;
}
