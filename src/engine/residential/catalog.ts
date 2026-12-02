import type { ConductorRole, InstallZone, ResCompSpec, ResCompType, WireGauge } from './types';

export const WIRE_GAUGES: readonly WireGauge[] = [1.5, 2.5, 4, 6, 10];

export const ZONE_LABELS: Record<InstallZone, string> = {
  dry: 'غرفة جافة',
  wet: 'منطقة رطبة (مطبخ/غسيل)',
  bathroom: 'حمام / محيط مائي',
};

export const CONDUCTOR_META: Record<
  ConductorRole,
  {
    label: string;
    short: string;
    colorHex: string;
    colorNum: number;
    defaultGauge: WireGauge;
  }
> = {
  L: { label: 'موصل الطور (L)', short: 'L', colorHex: '#b91c1c', colorNum: 0xb91c1c, defaultGauge: 1.5 },
  N: { label: 'الموصل الحيادي (N)', short: 'N', colorHex: '#2563eb', colorNum: 0x2563eb, defaultGauge: 1.5 },
  PE: { label: 'موصل الحماية / التأريض (PE)', short: 'PE', colorHex: '#16a34a', colorNum: 0x16a34a, defaultGauge: 2.5 },
  SW: { label: 'سلك رجوع القاطعة (SW)', short: 'SW', colorHex: '#ea580c', colorNum: 0xea580c, defaultGauge: 1.5 },
};

export const RES_CATALOG: Record<ResCompType, ResCompSpec> = {
  supply: {
    type: 'supply',
    name: 'مصدر التغذية 230V',
    category: 'protection',
    width: 112,
    height: 84,
    defaults: { label: 'تغذية 230V', zone: 'dry' },
    terminals: [
      { id: 'L', label: 'L', role: 'L_OUT', pos: [50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N_OUT', pos: [50, 0], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE_OUT', pos: [50, 25], accepted: ['PE'] },
    ],
  },
  main_breaker: {
    type: 'main_breaker',
    name: 'قاطع رئيسي (Disjoncteur)',
    category: 'protection',
    width: 116,
    height: 84,
    defaults: { on: true, ratingA: 32, label: 'قاطع رئيسي', zone: 'dry' },
    hasToggle: true,
    propKind: 'main_breaker',
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', pos: [-50, -25], accepted: ['L'] },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', pos: [-50, 25], accepted: ['N'] },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', pos: [50, -25], accepted: ['L'] },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', pos: [50, 25], accepted: ['N'] },
    ],
  },
  rcd: {
    type: 'rcd',
    name: 'قاطع تفاضلي (DDR 30mA)',
    category: 'protection',
    width: 116,
    height: 84,
    defaults: { on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
    hasToggle: true,
    propKind: 'rcd',
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', pos: [-50, -25], accepted: ['L'] },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', pos: [-50, 25], accepted: ['N'] },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', pos: [50, -25], accepted: ['L'] },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', pos: [50, 25], accepted: ['N'] },
    ],
  },
  mcb: {
    type: 'mcb',
    name: 'قاطع آلي فرعي (MCB)',
    category: 'protection',
    width: 112,
    height: 80,
    defaults: { on: true, ratingA: 16, label: 'Q1', zone: 'dry' },
    hasToggle: true,
    propKind: 'mcb',
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', pos: [-50, -25], accepted: ['L'] },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', pos: [-50, 25], accepted: ['N'] },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', pos: [50, -25], accepted: ['L'] },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', pos: [50, 25], accepted: ['N'] },
    ],
  },
  n_bar: {
    type: 'n_bar',
    name: 'قضيب توزيع الحيادي (N)',
    category: 'protection',
    width: 116,
    height: 54,
    defaults: { label: 'قضيب N', zone: 'dry' },
    terminals: [
      { id: 'N1', label: 'N1', role: 'BUS', pos: [-50, 0], accepted: ['N'] },
      { id: 'N2', label: 'N2', role: 'BUS', pos: [-25, 25], accepted: ['N'] },
      { id: 'N3', label: 'N3', role: 'BUS', pos: [25, 25], accepted: ['N'] },
      { id: 'N4', label: 'N4', role: 'BUS', pos: [50, 0], accepted: ['N'] },
    ],
  },
  pe_bar: {
    type: 'pe_bar',
    name: 'قضيب التأريض (PE)',
    category: 'protection',
    width: 116,
    height: 54,
    defaults: { label: 'قضيب PE', zone: 'dry' },
    terminals: [
      { id: 'PE1', label: 'PE1', role: 'BUS', pos: [-50, 0], accepted: ['PE'] },
      { id: 'PE2', label: 'PE2', role: 'BUS', pos: [-25, 25], accepted: ['PE'] },
      { id: 'PE3', label: 'PE3', role: 'BUS', pos: [25, 25], accepted: ['PE'] },
      { id: 'PE4', label: 'PE4', role: 'BUS', pos: [50, 0], accepted: ['PE'] },
    ],
  },
  junction_box: {
    type: 'junction_box',
    name: 'علبة توصيل وتفرع',
    category: 'conductors',
    width: 84,
    height: 84,
    defaults: { label: 'علبة تفرع', zone: 'dry' },
    terminals: [
      { id: 'T1', label: '1', role: 'BUS', pos: [-50, 0] },
      { id: 'T2', label: '2', role: 'BUS', pos: [50, 0] },
      { id: 'T3', label: '3', role: 'BUS', pos: [0, -50] },
      { id: 'T4', label: '4', role: 'BUS', pos: [0, 50] },
    ],
  },
  conduit: {
    type: 'conduit',
    name: 'أنبوب / قناة تمديد',
    category: 'conductors',
    width: 108,
    height: 44,
    defaults: { label: 'قناة ∅16', zone: 'dry' },
    terminals: [
      { id: 'A', label: 'مدخل', role: 'PASS', pos: [-50, 0] },
      { id: 'B', label: 'مخرج', role: 'PASS', pos: [50, 0] },
    ],
  },
  switch_1way: {
    type: 'switch_1way',
    name: 'قاطعة بسيطة (Simple)',
    category: 'control',
    width: 108,
    height: 60,
    defaults: { on: false, label: 'S1', zone: 'dry' },
    hasToggle: true,
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', pos: [-50, 0], accepted: ['L', 'SW'] },
      { id: 'L1', label: 'L1', role: 'L1', pos: [50, 0], accepted: ['SW', 'L'] },
    ],
  },
  switch_2way: {
    type: 'switch_2way',
    name: 'قاطعة ذهاب وإياب (Va-et-vient)',
    category: 'control',
    width: 112,
    height: 84,
    defaults: { way: 'A', label: 'VV', zone: 'dry' },
    hasToggle: true,
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', pos: [-50, 0], accepted: ['L', 'SW'] },
      { id: 'L1', label: 'L1', role: 'L1', pos: [50, -25], accepted: ['SW'] },
      { id: 'L2', label: 'L2', role: 'L2', pos: [50, 25], accepted: ['SW'] },
    ],
  },
  switch_intermediate: {
    type: 'switch_intermediate',
    name: 'قاطعة تبادلية (Permutateur)',
    category: 'control',
    width: 112,
    height: 84,
    defaults: { on: false, label: 'PERM', zone: 'dry' },
    hasToggle: true,
    terminals: [
      { id: 'L1', label: 'L1', role: 'L1', pos: [-50, -25], accepted: ['SW'] },
      { id: 'L2', label: 'L2', role: 'L2', pos: [-50, 25], accepted: ['SW'] },
      { id: 'R1', label: 'R1', role: 'R1', pos: [50, -25], accepted: ['SW'] },
      { id: 'R2', label: 'R2', role: 'R2', pos: [50, 25], accepted: ['SW'] },
    ],
  },
  push_button: {
    type: 'push_button',
    name: 'زر ضاغط (Bouton poussoir)',
    category: 'control',
    width: 108,
    height: 60,
    defaults: { on: false, label: 'BP1', zone: 'dry' },
    hasToggle: true,
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', pos: [-50, 0], accepted: ['L', 'SW'] },
      { id: 'BP', label: 'BP', role: 'BP', pos: [50, 0], accepted: ['SW', 'L'] },
    ],
  },
  teleruptor: {
    type: 'teleruptor',
    name: 'مرحل نبضي (Télérupteur)',
    category: 'control',
    width: 116,
    height: 84,
    defaults: { on: false, label: 'TL1', zone: 'dry' },
    hasToggle: true,
    terminals: [
      { id: 'A1', label: 'A1', role: 'A1', pos: [-50, -25], accepted: ['SW', 'L'] },
      { id: 'A2', label: 'A2', role: 'A2', pos: [-50, 25], accepted: ['N'] },
      { id: 'C_IN', label: '1 (L)', role: 'C_IN', pos: [50, -25], accepted: ['L'] },
      { id: 'C_OUT', label: '2 (SW)', role: 'C_OUT', pos: [50, 25], accepted: ['SW'] },
    ],
  },
  timer_stair: {
    type: 'timer_stair',
    name: 'مؤقت زمني للسلالم (Minuterie)',
    category: 'control',
    width: 116,
    height: 84,
    defaults: { on: false, delayMin: 2, label: 'MIN1', zone: 'dry' },
    hasToggle: true,
    propKind: 'timer_stair',
    terminals: [
      { id: 'BP', label: 'BP', role: 'BP', pos: [-50, -25], accepted: ['SW', 'L'] },
      { id: 'N', label: 'N', role: 'N', pos: [-50, 25], accepted: ['N'] },
      { id: 'L_IN', label: 'L↓', role: 'L_IN', pos: [50, -25], accepted: ['L'] },
      { id: 'L_OUT', label: '4 (SW)', role: 'L_OUT', pos: [50, 25], accepted: ['SW'] },
    ],
  },
  lamp: {
    type: 'lamp',
    name: 'مصباح إنارة (230V)',
    category: 'loads',
    width: 108,
    height: 76,
    defaults: { powerW: 60, label: 'H1', zone: 'dry' },
    propKind: 'lamp',
    terminals: [
      { id: 'L', label: 'L/SW', role: 'L', pos: [-50, -25], accepted: ['SW', 'L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
  socket: {
    type: 'socket',
    name: 'مأخذ كهربائي (2P+T)',
    category: 'loads',
    width: 112,
    height: 84,
    defaults: { powerW: 2000, label: 'P1', zone: 'dry' },
    propKind: 'socket',
    terminals: [
      { id: 'L', label: 'L', role: 'L', pos: [-50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
  water_heater: {
    type: 'water_heater',
    name: 'سخان ماء كهربائي (Chauffe-eau)',
    category: 'loads',
    width: 114,
    height: 84,
    defaults: { powerW: 2000, label: 'CE1', zone: 'wet', room: 'bathroom' },
    propKind: 'appliance',
    terminals: [
      { id: 'L', label: 'L', role: 'L', pos: [-50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
  washer: {
    type: 'washer',
    name: 'غسالة ملابس (Lave-linge)',
    category: 'loads',
    width: 114,
    height: 84,
    defaults: { powerW: 2500, label: 'LL1', zone: 'wet', room: 'kitchen' },
    propKind: 'appliance',
    terminals: [
      { id: 'L', label: 'L', role: 'L', pos: [-50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
  ac_unit: {
    type: 'ac_unit',
    name: 'مكيف هواء (Climatiseur)',
    category: 'loads',
    width: 116,
    height: 84,
    defaults: { powerW: 2500, label: 'CLIM1', zone: 'dry', room: 'salon' },
    propKind: 'appliance',
    terminals: [
      { id: 'L', label: 'L', role: 'L', pos: [-50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
  oven: {
    type: 'oven',
    name: 'فرن / موقد كهربائي (32A)',
    category: 'loads',
    width: 116,
    height: 84,
    defaults: { powerW: 5500, label: 'FOUR1', zone: 'wet', room: 'kitchen' },
    propKind: 'appliance',
    terminals: [
      { id: 'L', label: 'L', role: 'L', pos: [-50, -25], accepted: ['L'] },
      { id: 'N', label: 'N', role: 'N', pos: [50, -25], accepted: ['N'] },
      { id: 'PE', label: 'PE', role: 'PE', pos: [0, 50], accepted: ['PE'] },
    ],
  },
};

export const RES_COMP_TYPES = Object.keys(RES_CATALOG) as ResCompType[];

export function isResLoadType(t: ResCompType): boolean {
  return (
    t === 'lamp' ||
    t === 'socket' ||
    t === 'water_heater' ||
    t === 'washer' ||
    t === 'ac_unit' ||
    t === 'oven'
  );
}

export function isResDedicatedApplianceType(t: ResCompType): boolean {
  return t === 'water_heater' || t === 'washer' || t === 'ac_unit' || t === 'oven';
}

export function isResSwitchControlType(t: ResCompType): boolean {
  return (
    t === 'switch_1way' ||
    t === 'switch_2way' ||
    t === 'switch_intermediate' ||
    t === 'push_button'
  );
}

export function defaultLoadPowerW(t: ResCompType): number {
  if (t === 'lamp') return 60;
  if (t === 'oven') return 5500;
  if (t === 'washer' || t === 'ac_unit') return 2500;
  return 2000;
}

export function minWireGaugeForLoad(t: ResCompType): WireGauge {
  if (t === 'oven') return 6;
  if (t === 'lamp') return 1.5;
  return 2.5;
}

export function recommendedMcbForLoad(t: ResCompType): number {
  if (t === 'oven') return 32;
  if (t === 'lamp') return 10;
  return 20;
}
