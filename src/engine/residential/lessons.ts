import { analyzeResidential, type ResAnalysisResult } from './analyzer';
import type { SafetyEvaluation } from './safetyRules';
import type { ResComp, ResWire } from './types';

export type ResLessonTrack = 'lighting' | 'two_way' | 'sockets' | 'distribution' | 'specialized';
export type ResLessonDifficulty = 'أساسي' | 'متوسط' | 'متقدم';

export interface ResChecklistItem {
  id: string;
  label: string;
  ok: boolean;
}

export interface ResLessonEvaluation {
  lessonId: string;
  passed: boolean;
  checklist: ResChecklistItem[];
  completedSteps: number;
  totalSteps: number;
  summary: string;
}

export interface ResLessonSpec {
  id: string;
  order: number;
  track: ResLessonTrack;
  trackLabel: string;
  difficulty: ResLessonDifficulty;
  title: string;
  goal: string;
  standardRefs: string[];
  steps: string[];
  hints: string[];
  starter: {
    comps: ResComp[];
    wires: ResWire[];
  };
  referenceSolution: {
    comps: ResComp[];
    wires: ResWire[];
  };
  evaluate: (
    comps: ResComp[],
    wires: ResWire[],
    analysis: ResAnalysisResult,
    safety: SafetyEvaluation,
  ) => ResLessonEvaluation;
}

function cloneComps(comps: ResComp[]): ResComp[] {
  return comps.map((c) => ({ ...c }));
}

function makeEval(lessonId: string, checklist: ResChecklistItem[], passSummary: string, failSummary: string): ResLessonEvaluation {
  const completedSteps = checklist.filter((i) => i.ok).length;
  const totalSteps = checklist.length;
  const passed = totalSteps > 0 && completedSteps === totalSteps;
  return {
    lessonId,
    passed,
    checklist,
    completedSteps,
    totalSteps,
    summary: passed ? passSummary : failSummary,
  };
}

// ---------- Lesson 1: الإنارة البسيطة الآمنة ----------
const L1_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 125, y: 200, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 275, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 450, y: 200, r: 0, on: true, ratingA: 10, label: 'Q1 (إنارة)', zone: 'dry' },
  { id: 'rc4', t: 'switch_1way', x: 625, y: 150, r: 0, on: false, label: 'S1', zone: 'dry' },
  { id: 'rc5', t: 'lamp', x: 825, y: 200, r: 0, powerW: 60, label: 'H1', zone: 'dry' },
  { id: 'rc6', t: 'pe_bar', x: 450, y: 350, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L1_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc6.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L1_SOLUTION_WIRES: ResWire[] = [
  ...L1_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw7', a: 'rc4.L1', b: 'rc5.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw8', a: 'rc3.N_OUT', b: 'rc5.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw9', a: 'rc6.PE4', b: 'rc5.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
];

// ---------- Lesson 2: إنارة الذهاب والإياب (Va-et-Vient) ----------
const L2_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 100, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 250, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 400, y: 225, r: 0, on: true, ratingA: 10, label: 'Q1 (إنارة)', zone: 'dry' },
  { id: 'rc4', t: 'switch_2way', x: 550, y: 150, r: 0, way: 'A', label: 'S1', zone: 'dry' },
  { id: 'rc5', t: 'switch_2way', x: 750, y: 150, r: 180, way: 'A', label: 'S2', zone: 'dry' },
  { id: 'rc6', t: 'lamp', x: 925, y: 225, r: 0, powerW: 60, label: 'H1 (رواق)', zone: 'dry' },
  { id: 'rc7', t: 'pe_bar', x: 400, y: 375, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L2_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc7.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L2_SOLUTION_WIRES: ResWire[] = [
  ...L2_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw7', a: 'rc4.L1', b: 'rc5.L1', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw8', a: 'rc4.L2', b: 'rc5.L2', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw9', a: 'rc5.COM', b: 'rc6.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw10', a: 'rc3.N_OUT', b: 'rc6.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw11', a: 'rc7.PE4', b: 'rc6.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
];

// ---------- Lesson 3: دائرة المآخذ المؤرّضة 2P+T ----------
const L3_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 125, y: 200, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 275, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 450, y: 200, r: 0, on: true, ratingA: 16, label: 'Q2 (مآخذ)', zone: 'dry' },
  { id: 'rc4', t: 'socket', x: 750, y: 200, r: 0, powerW: 2000, label: 'P1 (2P+T)', zone: 'dry' },
  { id: 'rc5', t: 'pe_bar', x: 450, y: 350, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L3_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc5.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L3_SOLUTION_WIRES: ResWire[] = [
  ...L3_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.L', role: 'L', gauge: 2.5 },
  { id: 'rw7', a: 'rc3.N_OUT', b: 'rc4.N', role: 'N', gauge: 2.5 },
  { id: 'rw8', a: 'rc5.PE4', b: 'rc4.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
];

// ---------- Lesson 4: لوحة التوزيع وتجميع دوائر متعددة ----------
const L4_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 100, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'main_breaker', x: 250, y: 225, r: 0, on: true, ratingA: 32, label: 'قاطع رئيسي', zone: 'dry' },
  { id: 'rc3', t: 'rcd', x: 400, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc4', t: 'mcb', x: 575, y: 150, r: 0, on: true, ratingA: 10, label: 'Q1 (إنارة)', zone: 'dry' },
  { id: 'rc5', t: 'mcb', x: 575, y: 300, r: 0, on: true, ratingA: 16, label: 'Q2 (مآخذ)', zone: 'dry' },
  { id: 'rc6', t: 'n_bar', x: 400, y: 375, r: 0, label: 'قضيب N', zone: 'dry' },
  { id: 'rc7', t: 'pe_bar', x: 400, y: 475, r: 0, label: 'قضيب PE', zone: 'dry' },
  { id: 'rc8', t: 'switch_1way', x: 750, y: 125, r: 0, on: true, label: 'S1', zone: 'dry' },
  { id: 'rc9', t: 'lamp', x: 925, y: 150, r: 0, powerW: 60, label: 'H1', zone: 'dry' },
  { id: 'rc10', t: 'socket', x: 925, y: 325, r: 0, powerW: 2000, label: 'P1', zone: 'dry' },
];

const L4_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 10 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 10 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 6 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 6 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc7.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L4_SOLUTION_WIRES: ResWire[] = [
  ...L4_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.L_IN', role: 'L', gauge: 4, corner: 'hv' },
  { id: 'rw7', a: 'rc3.L_OUT', b: 'rc5.L_IN', role: 'L', gauge: 4, corner: 'vh' },
  { id: 'rw8', a: 'rc3.N_OUT', b: 'rc6.N1', role: 'N', gauge: 6, corner: 'vh' },
  { id: 'rw9', a: 'rc6.N2', b: 'rc4.N_IN', role: 'N', gauge: 4, corner: 'hv' },
  { id: 'rw10', a: 'rc6.N3', b: 'rc5.N_IN', role: 'N', gauge: 4, corner: 'hv' },
  { id: 'rw11', a: 'rc4.L_OUT', b: 'rc8.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw12', a: 'rc8.L1', b: 'rc9.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw13', a: 'rc4.N_OUT', b: 'rc9.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw14', a: 'rc5.L_OUT', b: 'rc10.L', role: 'L', gauge: 2.5, corner: 'hv' },
  { id: 'rw15', a: 'rc5.N_OUT', b: 'rc10.N', role: 'N', gauge: 2.5, corner: 'hv' },
  { id: 'rw16', a: 'rc7.PE3', b: 'rc9.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
  { id: 'rw17', a: 'rc7.PE4', b: 'rc10.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
];

// ---------- Lesson 5: الدارة المتخصصة والمناطق الرطبة ----------
const L5_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 125, y: 200, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 275, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 450, y: 200, r: 0, on: true, ratingA: 10, label: 'Q3 (سخان/غسالة)', zone: 'dry' },
  { id: 'rc4', t: 'socket', x: 750, y: 200, r: 0, powerW: 3500, label: 'P_WET', zone: 'wet' },
  { id: 'rc5', t: 'pe_bar', x: 450, y: 350, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L5_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc5.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L5_SOLUTION_COMPS: ResComp[] = L5_STARTER_COMPS.map((c) =>
  c.id === 'rc3' ? { ...c, ratingA: 20 } : c,
);

const L5_SOLUTION_WIRES: ResWire[] = [
  ...L5_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.L', role: 'L', gauge: 4 },
  { id: 'rw7', a: 'rc3.N_OUT', b: 'rc4.N', role: 'N', gauge: 4 },
  { id: 'rw8', a: 'rc5.PE4', b: 'rc4.PE', role: 'PE', gauge: 4, corner: 'hv' },
];

// ---------- Lesson 6: التحكم من 3 نقاط بالقاطعة التبادلية (Permutateur) ----------
const L6_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 75, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 200, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 325, y: 225, r: 0, on: true, ratingA: 10, label: 'Q1 (بهو)', zone: 'dry' },
  { id: 'rc4', t: 'switch_2way', x: 475, y: 175, r: 0, way: 'A', label: 'S1', zone: 'dry' },
  { id: 'rc5', t: 'switch_intermediate', x: 625, y: 175, r: 0, on: false, label: 'PERM', zone: 'dry' },
  { id: 'rc6', t: 'switch_2way', x: 775, y: 175, r: 180, way: 'A', label: 'S2', zone: 'dry' },
  { id: 'rc7', t: 'lamp', x: 950, y: 225, r: 0, powerW: 60, label: 'H1 (بهو)', zone: 'dry' },
  { id: 'rc8', t: 'pe_bar', x: 325, y: 375, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L6_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc8.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L6_SOLUTION_WIRES: ResWire[] = [
  ...L6_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw7', a: 'rc4.L1', b: 'rc5.L1', role: 'SW', gauge: 1.5 },
  { id: 'rw8', a: 'rc4.L2', b: 'rc5.L2', role: 'SW', gauge: 1.5 },
  { id: 'rw9', a: 'rc5.R1', b: 'rc6.L2', role: 'SW', gauge: 1.5 },
  { id: 'rw10', a: 'rc5.R2', b: 'rc6.L1', role: 'SW', gauge: 1.5 },
  { id: 'rw11', a: 'rc6.COM', b: 'rc7.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw12', a: 'rc3.N_OUT', b: 'rc7.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw13', a: 'rc8.PE4', b: 'rc7.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
];

// ---------- Lesson 7: إنارة الممرات بالمرحل النبضي والأزرار الضاغطة (Télérupteur) ----------
const L7_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 75, y: 225, r: 0, label: 'تغذية 230V', zone: 'dry' },
  { id: 'rc2', t: 'rcd', x: 200, y: 225, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
  { id: 'rc3', t: 'mcb', x: 325, y: 225, r: 0, on: true, ratingA: 10, label: 'Q1 (سلم)', zone: 'dry' },
  { id: 'rc4', t: 'push_button', x: 475, y: 125, r: 0, on: false, label: 'BP1', zone: 'dry' },
  { id: 'rc5', t: 'push_button', x: 475, y: 225, r: 0, on: false, label: 'BP2', zone: 'dry' },
  { id: 'rc6', t: 'teleruptor', x: 675, y: 200, r: 0, on: false, label: 'TL1', zone: 'dry' },
  { id: 'rc7', t: 'lamp', x: 875, y: 150, r: 0, powerW: 60, label: 'H1 (ط1)', zone: 'dry' },
  { id: 'rc8', t: 'lamp', x: 875, y: 325, r: 0, powerW: 60, label: 'H2 (ط2)', zone: 'dry' },
  { id: 'rc9', t: 'pe_bar', x: 325, y: 425, r: 0, label: 'قضيب PE', zone: 'dry' },
];

const L7_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc9.PE1', role: 'PE', gauge: 6, corner: 'vh' },
];

const L7_SOLUTION_WIRES: ResWire[] = [
  ...L7_STARTER_WIRES,
  { id: 'rw6', a: 'rc3.L_OUT', b: 'rc4.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw7', a: 'rc3.L_OUT', b: 'rc5.COM', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw8', a: 'rc4.BP', b: 'rc6.A1', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw9', a: 'rc5.BP', b: 'rc6.A1', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw10', a: 'rc3.N_OUT', b: 'rc6.A2', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw11', a: 'rc3.L_OUT', b: 'rc6.C_IN', role: 'L', gauge: 1.5, corner: 'hv' },
  { id: 'rw12', a: 'rc6.C_OUT', b: 'rc7.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw13', a: 'rc6.C_OUT', b: 'rc8.L', role: 'SW', gauge: 1.5, corner: 'hv' },
  { id: 'rw14', a: 'rc3.N_OUT', b: 'rc7.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw15', a: 'rc3.N_OUT', b: 'rc8.N', role: 'N', gauge: 1.5, corner: 'hv' },
  { id: 'rw16', a: 'rc9.PE4', b: 'rc7.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
  { id: 'rw17', a: 'rc9.PE3', b: 'rc8.PE', role: 'PE', gauge: 1.5, corner: 'vh' },
];

// ---------- Lesson 8: الأحمال الثقيلة المتخصصة (سخان ماء 20A + فرن 32A) ----------
const L8_STARTER_COMPS: ResComp[] = [
  { id: 'rc1', t: 'supply', x: 75, y: 250, r: 0, label: 'تغذية 230V', zone: 'dry', room: 'board' },
  { id: 'rc2', t: 'main_breaker', x: 200, y: 250, r: 0, on: true, ratingA: 40, label: 'AGCP', zone: 'dry', room: 'board' },
  { id: 'rc3', t: 'rcd', x: 325, y: 250, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry', room: 'board' },
  { id: 'rc4', t: 'n_bar', x: 325, y: 400, r: 0, label: 'قضيب N', zone: 'dry', room: 'board' },
  { id: 'rc5', t: 'pe_bar', x: 325, y: 500, r: 0, label: 'قضيب PE', zone: 'dry', room: 'board' },
  { id: 'rc6', t: 'mcb', x: 500, y: 175, r: 0, on: true, ratingA: 20, label: 'Q1 (سخان)', zone: 'dry', room: 'board' },
  { id: 'rc7', t: 'mcb', x: 500, y: 350, r: 0, on: true, ratingA: 16, label: 'Q2 (فرن)', zone: 'dry', room: 'board' },
  { id: 'rc8', t: 'water_heater', x: 800, y: 175, r: 0, powerW: 2000, label: 'CE1', zone: 'wet', room: 'bathroom' },
  { id: 'rc9', t: 'oven', x: 800, y: 350, r: 0, powerW: 5500, label: 'FOUR1', zone: 'wet', room: 'kitchen' },
];

const L8_STARTER_WIRES: ResWire[] = [
  { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 10 },
  { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 10 },
  { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 10 },
  { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 10 },
  { id: 'rw5', a: 'rc1.PE', b: 'rc5.PE1', role: 'PE', gauge: 6, corner: 'vh' },
  { id: 'rw6', a: 'rc3.N_OUT', b: 'rc4.N1', role: 'N', gauge: 10, corner: 'vh' },
  { id: 'rw7', a: 'rc3.L_OUT', b: 'rc6.L_IN', role: 'L', gauge: 4, corner: 'hv' },
  { id: 'rw8', a: 'rc4.N4', b: 'rc6.N_IN', role: 'N', gauge: 4, corner: 'hv' },
  { id: 'rw9', a: 'rc3.L_OUT', b: 'rc7.L_IN', role: 'L', gauge: 6, corner: 'hv' },
  { id: 'rw10', a: 'rc4.N3', b: 'rc7.N_IN', role: 'N', gauge: 6, corner: 'hv' },
];

const L8_SOLUTION_COMPS: ResComp[] = L8_STARTER_COMPS.map((c) =>
  c.id === 'rc7' ? { ...c, ratingA: 32 } : c,
);

const L8_SOLUTION_WIRES: ResWire[] = [
  ...L8_STARTER_WIRES,
  { id: 'rw11', a: 'rc6.L_OUT', b: 'rc8.L', role: 'L', gauge: 2.5, corner: 'hv' },
  { id: 'rw12', a: 'rc6.N_OUT', b: 'rc8.N', role: 'N', gauge: 2.5, corner: 'hv' },
  { id: 'rw13', a: 'rc5.PE4', b: 'rc8.PE', role: 'PE', gauge: 2.5, corner: 'hv' },
  { id: 'rw14', a: 'rc7.L_OUT', b: 'rc9.L', role: 'L', gauge: 6, corner: 'hv' },
  { id: 'rw15', a: 'rc7.N_OUT', b: 'rc9.N', role: 'N', gauge: 6, corner: 'hv' },
  { id: 'rw16', a: 'rc5.PE3', b: 'rc9.PE', role: 'PE', gauge: 6, corner: 'hv' },
];

export const RESIDENTIAL_LESSONS: readonly ResLessonSpec[] = [
  {
    id: 'res-l1-lighting',
    order: 1,
    track: 'lighting',
    trackLabel: 'الإنارة البسيطة',
    difficulty: 'أساسي',
    title: 'الدرس 1: دارة الإنارة البسيطة الآمنة',
    goal: 'توصيل مصباح H1 عبر قاطعة أحادية S1 تقطع الطور (L)، مع الحيادي (N) والتأريض (PE) بمقطع 1.5 mm² وحماية DDR 30mA و MCB 10A.',
    standardRefs: ['NA CEI 60364-5-53', 'NA 10118'],
    steps: [
      'وصّل مخرج الطور L_OUT في القاطع Q1 (10A) إلى القطب COM في القاطعة S1 بسلك طور (L 1.5mm²).',
      'وصّل مخرج القاطعة L1 إلى قطب الطور L في المصباح H1 بسلك رجوع (SW 1.5mm²).',
      'وصّل مخرج الحيادي N_OUT في Q1 مباشرة إلى قطب N في المصباح H1 بسلك أزرق (N 1.5mm²).',
      'وصّل خط التأريض PE من قضيب PE إلى قطب PE في المصباح بسلك أخضر-أصفر (PE 1.5mm²).',
      'انقر على القاطعة S1 لتجربة إضاءة المصباح وإطفائه.',
    ],
    hints: [
      'تذكّر القاعدة الذهبية: القاطعة تقطع الطور (L) دائماً ولا تُوضع أبداً على الحيادي (N).',
      'اختر موصل L ثم اسحب من القطب Q1.L_OUT إلى S1.COM، ثم غيّر الموصل إلى SW من S1.L1 إلى H1.L.',
      'أكمل عودة الحيادي من Q1.N_OUT إلى H1.N ثم وصل قضيب PE بقطب H1.PE.',
    ],
    starter: { comps: L1_STARTER_COMPS, wires: L1_STARTER_WIRES },
    referenceSolution: { comps: L1_STARTER_COMPS, wires: L1_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const hasProt = comps.some((c) => c.t === 'rcd' && (c.sensitivityMa ?? 30) <= 30) &&
        comps.some((c) => c.t === 'mcb' && (c.ratingA ?? 16) <= 16);
      const sw = comps.find((c) => c.t === 'switch_1way');
      const lamps = comps.filter((c) => c.t === 'lamp');
      const swOnPhase = !!sw && !analysis.switchOnNeutralIds.includes(sw.id) && analysis.compResults[sw.id]?.hasPhase;

      let togglesLamp = false;
      if (sw && lamps.length > 0) {
        const simOn = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === sw.id ? { ...c, on: true } : c)),
          wires,
        );
        const simOff = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === sw.id ? { ...c, on: false } : c)),
          wires,
        );
        togglesLamp = lamps.some(
          (l) => simOn.compResults[l.id]?.active === true && simOff.compResults[l.id]?.active === false,
        );
      }

      const hasEarth = lamps.length > 0 && lamps.every((l) => analysis.compResults[l.id]?.hasEarth);
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'prot', label: 'حماية DDR 30mA وقاطع إنارة MCB (10A/16A)', ok: hasProt },
          { id: 'sw_phase', label: 'القاطعة S1 تقطع الطور (L) وليس الحيادي', ok: swOnPhase },
          { id: 'pe', label: 'استمرارية موصل التأريض PE إلى المصباح', ok: hasEarth },
          { id: 'ctrl', label: 'المصباح يضيء وينطفئ بتحكم القاطعة S1', ok: togglesLamp },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'أحسنت! دارة الإنارة البسيطة مطابقة للسلامة وتعمل بتحكم سليم على الطور.',
        'أكمل التوصيلات المتبقية وتأكد من مرور الطور عبر S1 مع توصيل N و PE.',
      );
    },
  },
  {
    id: 'res-l2-two-way',
    order: 2,
    track: 'two_way',
    trackLabel: 'الذهاب والإياب',
    difficulty: 'متوسط',
    title: 'الدرس 2: إنارة الذهاب والإياب (Va-et-Vient)',
    goal: 'التحكم في مصباح رواق H1 من نقطتين (S1 و S2) باستعمال قاطعتين ثلاثيتي الأقطاب وموصلَي ربط (SW).',
    standardRefs: ['NA CEI 60364', 'تمديد الرواق والسلالم'],
    steps: [
      'أدخل الطور (L 1.5mm²) من مخرج القاطع Q1.L_OUT إلى القطب المشترك COM في القاطعة الأولى S1.',
      'اربط القطبين L1 و L2 في S1 مع L1 و L2 في S2 باستعمال سلكيْ موصل SW (الناقلان).',
      'وصّل القطب المشترك COM في القاطعة الثانية S2 إلى قطب الطور L في المصباح H1 بسلك SW.',
      'وصّل الحيادي N والتأريض PE إلى المصباح H1، ثم بدّل S1 و S2 للتأكد من التحكم المزدوج.',
    ],
    hints: [
      'القاطعة الأولى تأخذ الطور على COM، ولا تأخذ أي حيادي N.',
      'يُربط S1.L1 مع S2.L1 وS1.L2 مع S2.L2 بسلكيْ SW (البرتقالي) بمقطع 1.5mm².',
      'يخرج السلك من S2.COM نحو المصباح H1.L، بينما يذهب Q1.N_OUT مباشرة إلى H1.N.',
    ],
    starter: { comps: L2_STARTER_COMPS, wires: L2_STARTER_WIRES },
    referenceSolution: { comps: L2_STARTER_COMPS, wires: L2_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const hasProt = comps.some((c) => c.t === 'rcd' && (c.sensitivityMa ?? 30) <= 30) &&
        comps.some((c) => c.t === 'mcb' && (c.ratingA ?? 16) <= 16);
      const twoWays = comps.filter((c) => c.t === 'switch_2way');
      const lamps = comps.filter((c) => c.t === 'lamp');

      let trueVaEtVient = false;
      if (twoWays.length >= 2 && lamps.length > 0) {
        const [s1, s2] = twoWays;
        const testCombo = (w1: 'A' | 'B', w2: 'A' | 'B') => {
          const sim = analyzeResidential(
            cloneComps(comps).map((c) =>
              c.id === s1.id ? { ...c, way: w1 } : c.id === s2.id ? { ...c, way: w2 } : c,
            ),
            wires,
          );
          return lamps.some((l) => sim.compResults[l.id]?.active === true);
        };
        const aa = testCombo('A', 'A');
        const ab = testCombo('A', 'B');
        const ba = testCombo('B', 'A');
        const bb = testCombo('B', 'B');
        // في الذهاب والإياب الحقيقي: تبديل أي من القاطعتين يعكس حالة المصباح دائماً
        trueVaEtVient = aa !== ab && aa !== ba && bb !== ab && bb !== ba;
      }

      const swCountOk = twoWays.length >= 2 && twoWays.every((s) => !analysis.switchOnNeutralIds.includes(s.id));
      const hasPEAndN = lamps.length > 0 && lamps.every((l) => analysis.compResults[l.id]?.hasEarth);
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'prot', label: 'حماية DDR 30mA وقاطع إنارة MCB', ok: hasProt },
          { id: 'sws', label: 'قاطعتان ذهاب وإياب (S1 و S2) على مسار الطور', ok: swCountOk },
          { id: 'vaetvient', label: 'تحقق منطق الذهاب والإياب (تبديل S1 أو S2 يقلب حالة المصباح)', ok: trueVaEtVient },
          { id: 'pe', label: 'تأريض المصباح H1 بالموصل PE', ok: hasPEAndN },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'ممتاز! تركيب الذهاب والإياب صحيح ويعمل في جميع وضعيات S1 وS2 بأمان تام.',
        'اربط L1/L2 بين S1 وS2 بسلكي SW، واجعل الطور يدخل عبر S1.COM ويخرج من S2.COM إلى المصباح.',
      );
    },
  },
  {
    id: 'res-l3-sockets',
    order: 3,
    track: 'sockets',
    trackLabel: 'المآخذ المؤرّضة',
    difficulty: 'أساسي',
    title: 'الدرس 3: دائرة المآخذ الكهربائية المؤرّضة (2P+T)',
    goal: 'تغذية مأخذ كهربائي 2P+T بموصلات 2.5 mm² على الأقل مع تأريض إلزامي PE وحماية MCB 16A/20A وDDR 30mA.',
    standardRefs: ['NA 10118', 'NA CEI 60364-4-41'],
    steps: [
      'اضبط مقطع السلك الافتراضي على 2.5 mm² من شريط أو لوحة العناصر قبل التوصيل.',
      'وصّل الطور L (2.5mm²) من Q2.L_OUT إلى القطب L في المأخذ P1.',
      'وصّل الحيادي N (2.5mm²) من Q2.N_OUT إلى القطب N في المأخذ P1.',
      'وصّل موصل الحماية PE (2.5mm²) من قضيب PE إلى القطب PE في المأخذ P1.',
    ],
    hints: [
      'دوائر المآخذ تمنع مقطع 1.5 mm² منعاً باتاً؛ يجب أن يكون L وN وPE بمقطع ≥ 2.5 mm².',
      'تأكد من اختيار سلك PE الأخضر-الأصفر لربط قضيب PE بالمأخذ لتجنب تنبيه «مأخذ غير مؤرّض».',
    ],
    starter: { comps: L3_STARTER_COMPS, wires: L3_STARTER_WIRES },
    referenceSolution: { comps: L3_STARTER_COMPS, wires: L3_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const sockets = comps.filter((c) => c.t === 'socket');
      const hasProt = comps.some((c) => c.t === 'rcd' && (c.sensitivityMa ?? 30) <= 30) &&
        comps.some((c) => c.t === 'mcb' && (c.ratingA ?? 16) >= 16 && (c.ratingA ?? 16) <= 20);
      const energized = sockets.length > 0 && sockets.every((s) => analysis.compResults[s.id]?.active);
      const earthed = sockets.length > 0 && sockets.every((s) => analysis.compResults[s.id]?.hasEarth);
      const gaugeOk =
        wires.length > 0 &&
        !safety.alerts.some((a) => a.code === 'UNDERSIZED_SOCKET_WIRE' || a.code === 'BREAKER_EXCEEDS_WIRE_GAUGE');
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'prot', label: 'حماية DDR 30mA وقاطع مآخذ 16A أو 20A', ok: hasProt },
          { id: 'feed', label: 'تغذية المأخذ P1 بتوتر 230V (طور L وحيادي N)', ok: energized },
          { id: 'pe', label: 'توصيل قطب التأريض PE للمأخذ', ok: earthed },
          { id: 'gauge', label: 'مقطع الموصلات ≥ 2.5 mm² متوافق مع القاطع', ok: gaugeOk },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'رائع! دائرة المأخذ 2P+T مؤرّضة ومحمية بمقطع 2.5 mm² وفق معيار NA 10118.',
        'اربط L وN وPE نحو المأخذ P1 بمقطع 2.5 mm² على الأقل.',
      );
    },
  },
  {
    id: 'res-l4-distribution',
    order: 4,
    track: 'distribution',
    trackLabel: 'لوحة التوزيع',
    difficulty: 'متوسط',
    title: 'الدرس 4: لوحة التوزيع وتجميع دوائر متعددة',
    goal: 'توزيع التغذية من القاطع الرئيسي والتفاضلي نحو قاطعين فرعيين (Q1 إنارة 10A و Q2 مآخذ 16A) باستعمال قضيبي N وPE.',
    standardRefs: ['NA CEI 60364', 'تنظيم لوحة التوزيع'],
    steps: [
      'وزّع الطور من DDR.L_OUT إلى مدخل كل من Q1.L_IN و Q2.L_IN (سلك L 4mm²).',
      'انقل الحيادي من DDR.N_OUT إلى قضيب التوزيع N ثم وزّعه إلى Q1.N_IN و Q2.N_IN.',
      'وصّل دارة الإنارة من Q1 عبر القاطعة S1 نحو المصباح H1 (1.5mm²).',
      'وصّل دارة المأخذ من Q2 نحو المأخذ P1 (2.5mm²)، وأرّض H1 وP1 من قضيب PE.',
    ],
    hints: [
      'قضيب N يوزّع الحيادي الآتي من مخرج التفاضلي DDR.N_OUT نحو مداخل القواطع الفرعية Q1 وQ2.',
      'تذكّر الفصل بين مقاطع الدوائر: 1.5mm² لفرع الإنارة Q1، و2.5mm² لفرع المآخذ Q2.',
    ],
    starter: { comps: L4_STARTER_COMPS, wires: L4_STARTER_WIRES },
    referenceSolution: { comps: L4_STARTER_COMPS, wires: L4_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const hasMainAndRcd =
        comps.some((c) => c.t === 'main_breaker' && analysis.compResults[c.id]?.energized) &&
        comps.some((c) => c.t === 'rcd' && (c.sensitivityMa ?? 30) <= 30 && analysis.compResults[c.id]?.energized);
      const nBarConnected = comps.some((c) => c.t === 'n_bar' && analysis.compResults[c.id]?.hasNeutral);
      const peBarConnected = comps.some((c) => c.t === 'pe_bar' && analysis.compResults[c.id]?.hasEarth);

      const lamps = comps.filter((c) => c.t === 'lamp');
      const sockets = comps.filter((c) => c.t === 'socket');
      const sw = comps.find((c) => c.t === 'switch_1way');
      let lightWorks = lamps.some((l) => analysis.compResults[l.id]?.active);
      if (!lightWorks && sw && lamps.length > 0) {
        const simOn = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === sw.id ? { ...c, on: true } : c)),
          wires,
        );
        lightWorks = lamps.some((l) => simOn.compResults[l.id]?.active);
      }
      const socketWorks = sockets.some(
        (s) => analysis.compResults[s.id]?.active && analysis.compResults[s.id]?.hasEarth,
      );
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'main_rcd', label: 'تغذية القاطع الرئيسي والتفاضلي DDR 30mA', ok: hasMainAndRcd },
          { id: 'bars', label: 'تشغيل قضيبي التوزيع (قضيب N وقضيب PE)', ok: nBarConnected && peBarConnected },
          { id: 'light', label: 'عمل دارة الإنارة الفرعية (Q1 + S1 + H1)', ok: lightWorks },
          { id: 'sock', label: 'عمل دارة المأخذ الفرعية (Q2 + P1 المؤرّض)', ok: socketWorks },
          { id: 'safe', label: 'مطابقة تامة للوحة التوزيع دون تنبيهات', ok: cleanSafety },
        ],
        'ممتاز! لوحة التوزيع تغذي فرعي الإنارة والمآخذ بشكل انتقائي ومنظم وفق المعايير.',
        'تحقق من تغذية قضيبي N وPE وتوصيل فرعي Q1 (إنارة) وQ2 (مآخذ) بالمقاطع الصحيحة.',
      );
    },
  },
  {
    id: 'res-l5-specialized',
    order: 5,
    track: 'specialized',
    trackLabel: 'الدوائر المتخصصة',
    difficulty: 'متقدم',
    title: 'الدرس 5: الدارة المتخصصة والمناطق الرطبة (3500W)',
    goal: 'تأمين دارة مخصصة لغسالة/سخان ماء (3500W) في منطقة رطبة بتعديل معيار القاطع إلى 20A وتمديد موصلات 2.5–4 mm² وتأريض PE.',
    standardRefs: ['NA CEI 60364-7-701', 'NA 10118', 'NA CEI 60364-4-43'],
    steps: [
      'حدّد القاطع الفرعي Q3 وغيّر معياره من 10A إلى 20A لأن حمل 3500W يسحب ~15.2A.',
      'اختر مقطع سلك 4 mm² (أو 2.5 mm²) المتوافق مع 20A.',
      'وصّل الطور L والحيادي N من Q3 إلى المأخذ الرطب P_WET (3500W).',
      'وصّل التأريض PE الإلزامي للمنطقة الرطبة من قضيب PE إلى P_WET.PE.',
    ],
    hints: [
      'تيار الحمل = 3500W ÷ 230V ≈ 15.22A، لذلك قاطع 10A سيفصل حرارياً فور التشغيل!',
      'اضبط معيار القاطع Q3 على 20A، واستعمل أسلاك 2.5 mm² أو 4 mm² لـ L وN وPE.',
    ],
    starter: { comps: L5_STARTER_COMPS, wires: L5_STARTER_WIRES },
    referenceSolution: { comps: L5_SOLUTION_COMPS, wires: L5_SOLUTION_WIRES },
    evaluate(comps, _wires, analysis, safety) {
      const mcb20 = comps.some(
        (c) => c.t === 'mcb' && (c.ratingA ?? 16) >= 20 && analysis.compResults[c.id]?.trippedBy === 'none',
      );
      const rcdOk = comps.some((c) => c.t === 'rcd' && (c.sensitivityMa ?? 30) <= 30);
      const wetLoad = comps.find((c) => c.t === 'socket' && (c.powerW ?? 0) >= 2000 && c.zone === 'wet');
      const wetActive = !!wetLoad && analysis.compResults[wetLoad.id]?.active && analysis.compResults[wetLoad.id]?.hasEarth;
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'mcb', label: 'ضبط قاطع متخصص MCB ≥ 20A دون فصل حراري', ok: mcb20 },
          { id: 'rcd', label: 'توافر حماية تفاضلية DDR 30mA للمنطقة الرطبة', ok: rcdOk },
          { id: 'wet', label: 'تشغيل الحمل المتخصص (≥2000W) وتأريضه في المنطقة الرطبة', ok: wetActive },
          { id: 'safe', label: 'خلو الدارة من أخطاء المقطع أو العزل أو السلامة', ok: cleanSafety },
        ],
        'احترافي! الدارة المتخصصة تعمل بأمان كامل (20A · DDR 30mA · تأريض PE ومقطع مناسب).',
        'اضبط القاطع على 20A، ووصّل L وN وPE بمقطع ≥ 2.5 mm² لتشغيل الحمل 3500W دون فصل.',
      );
    },
  },
  {
    id: 'res-l6-permutateur',
    order: 6,
    track: 'two_way',
    trackLabel: 'القاطعة التبادلية',
    difficulty: 'متقدم',
    title: 'الدرس 6: التحكم من 3 نقاط بالقاطعة التبادلية (Permutateur)',
    goal: 'توصيل مصباح بهو H1 ليعمل من 3 نقاط تحكم مستقلة عبر قاطعتي ذهاب وإياب (S1 و S2) تتوسطهما قاطعة تبادلية PERM ذات 4 أطراف.',
    standardRefs: ['NA CEI 60364', 'تمديد الذهاب والإياب والتبادلية'],
    steps: [
      'أدخل الطور (L 1.5mm²) من Q1.L_OUT إلى القطب المشترك COM في القاطعة الأولى S1.',
      'اربط القطبين L1 و L2 في S1 مع القطبين L1 و L2 في القاطعة التبادلية PERM باستعمال سلكي SW.',
      'اربط مخرجي القاطعة التبادلية R1 و R2 بقطبي القاطعة الثانية S2 (L1 و L2) بسلكي SW.',
      'وصّل S2.COM إلى المصباح H1.L بسلك SW، وأكمل الحيادي N والتأريض PE إلى H1.',
    ],
    hints: [
      'القاطعة التبادلية تعكس مسار سلكَي الناقل (SW) بين وضعية التوازي ووضعية التصالب.',
      'تحقّق من أن تبديل أي قاطعة من الثلاث (S1 أو PERM أو S2) يغيّر حالة المصباح H1.',
    ],
    starter: { comps: L6_STARTER_COMPS, wires: L6_STARTER_WIRES },
    referenceSolution: { comps: L6_STARTER_COMPS, wires: L6_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const twoWays = comps.filter((c) => c.t === 'switch_2way');
      const perm = comps.find((c) => c.t === 'switch_intermediate');
      const lamps = comps.filter((c) => c.t === 'lamp');
      let controlsAll3 = false;

      if (twoWays.length >= 2 && perm && lamps.length > 0) {
        const s1 = twoWays[0];
        const s2 = twoWays[1];
        const lampOn = (res: ResAnalysisResult) => lamps.some((l) => res.compResults[l.id]?.active === true);
        const base = lampOn(analysis);
        const simS1 = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === s1.id ? { ...c, way: c.way === 'B' ? 'A' : 'B' } : c)),
          wires,
        );
        const simPerm = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === perm.id ? { ...c, on: !c.on } : c)),
          wires,
        );
        const simS2 = analyzeResidential(
          cloneComps(comps).map((c) => (c.id === s2.id ? { ...c, way: c.way === 'B' ? 'A' : 'B' } : c)),
          wires,
        );
        controlsAll3 = lampOn(simS1) !== base && lampOn(simPerm) !== base && lampOn(simS2) !== base;
      }

      const hasEarth = lamps.length > 0 && lamps.every((l) => analysis.compResults[l.id]?.hasEarth);
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'parts', label: 'توصيل قاطعتي ذهاب وإياب مع قاطعة تبادلية PERM', ok: twoWays.length >= 2 && Boolean(perm) },
          { id: 'three_pts', label: 'كل قاطعة من النقاط الثلاث تتحكم في المصباح H1', ok: controlsAll3 },
          { id: 'pe', label: 'استمرارية موصل التأريض PE للمصباح', ok: hasEarth },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'ممتاز! دارة القاطعة التبادلية تعمل من جميع النقاط الثلاث بانتظام تام.',
        'أتمم ربط السلكين الناقلين (SW) عبر القاطعة التبادلية PERM بين S1 وS2 مع توصيل N وPE.',
      );
    },
  },
  {
    id: 'res-l7-teleruptor',
    order: 7,
    track: 'lighting',
    trackLabel: 'المرحل النبضي',
    difficulty: 'متقدم',
    title: 'الدرس 7: إنارة السلم بالمرحل النبضي (Télérupteur)',
    goal: 'تشغيل مصباحين متوازيين (H1 و H2) من زرين ضاغطين (BP1 و BP2) عبر مرحل نبضي TL1 مع تغذية ملفه بالحيادي A2.',
    standardRefs: ['NA CEI 60364-5-53', 'التحكم بالأزرار الضاغطة'],
    steps: [
      'أوصل الطور L من القاطع Q1.L_OUT إلى مداخل COM في كل من BP1 و BP2 وإلى قطب القدرة TL1.C_IN.',
      'اجمع مخرجي الزرين الضاغطين BP1.BP و BP2.BP بسلك تحكم (SW) نحو قطب الملف TL1.A1.',
      'أوصل الحيادي الأزرق N من Q1.N_OUT إلى قطب الملف TL1.A2 وإلى كل من H1.N و H2.N.',
      'وصّل مخرج القدرة TL1.C_OUT (SW) إلى H1.L و H2.L، وأرّض المصباحين عبر قضيب PE.',
    ],
    hints: [
      'المرحل النبضي يفصل بين دارة التحكم (الأزرار الضاغطة على التفرع نحو A1 وحيادي A2) ودارة القدرة (C_IN إلى C_OUT نحو المصابيح).',
      'لا تنسَ توصيل A2 بالحيادي N؛ بدونه لن يعمل ملف المرحل أبداً.',
    ],
    starter: { comps: L7_STARTER_COMPS, wires: L7_STARTER_WIRES },
    referenceSolution: { comps: L7_STARTER_COMPS, wires: L7_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const bps = comps.filter((c) => c.t === 'push_button');
      const tl = comps.find((c) => c.t === 'teleruptor');
      const lamps = comps.filter((c) => c.t === 'lamp');
      const coilHasN = Boolean(tl && analysis.compResults[tl.id]?.hasNeutral);

      let eachBpWorks = false;
      if (bps.length >= 2 && tl && lamps.length >= 2) {
        const simBp1 = analyzeResidential(
          cloneComps(comps).map((c) =>
            c.id === tl.id ? { ...c, on: false } : c.t === 'push_button' ? { ...c, on: c.id === bps[0].id } : c,
          ),
          wires,
        );
        const simBp2 = analyzeResidential(
          cloneComps(comps).map((c) =>
            c.id === tl.id ? { ...c, on: false } : c.t === 'push_button' ? { ...c, on: c.id === bps[1].id } : c,
          ),
          wires,
        );
        const allOn = (sim: ResAnalysisResult) => lamps.every((l) => sim.compResults[l.id]?.active === true);
        eachBpWorks = allOn(simBp1) && allOn(simBp2);
      }

      const allEarthed = lamps.length >= 2 && lamps.every((l) => analysis.compResults[l.id]?.hasEarth);
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'coil_n', label: 'تغذية ملف المرحل النبضي بالحيادي (A2 ← N)', ok: coilHasN },
          { id: 'bp_ctrl', label: 'تفعيل المصباحين معاً من كلا الزرين BP1 و BP2', ok: eachBpWorks },
          { id: 'pe', label: 'تأريض جميع مصابيح الممر/السلم (PE)', ok: allEarthed },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'عمل متقن! المرحل النبضي يشغّل مصابيح السلم بتحكم متعدد النقاط وآمن.',
        'أوصل الأزرار الضاغطة على التوازي مع A1، والحيادي على A2، ومخرج C_OUT نحو المصباحين.',
      );
    },
  },
  {
    id: 'res-l8-specialized-heavy',
    order: 8,
    track: 'specialized',
    trackLabel: 'الأحمال الثقيلة 32A',
    difficulty: 'متقدم',
    title: 'الدرس 8: الدوائر المتخصصة (سخان ماء 20A + فرن كهربائي 32A)',
    goal: 'ضبط وتمديد فرعين متخصصين: سخان ماء (2000W) على قاطع 20A بمقطع 2.5mm²، وفرن/موقد كهربائي (5500W) على قاطع 32A بمقطع إلزامي 6mm².',
    standardRefs: ['NA 10118', 'NA CEI 60364-4-43', 'دوائر الطهي والتسخين'],
    steps: [
      'حدّد القاطع Q2 (فرن) وارفعه من 16A إلى 32A لأن فرن 5500W يسحب ~23.9A.',
      'اختر مقطع 2.5mm² لتمديد L وN وPE من القاطع Q1 (20A) وقضيب PE إلى سخان الماء CE1.',
      'اختر مقطع 6mm² الإلزامي لتمديد L وN وPE من القاطع Q2 (32A) وقضيب PE إلى الفرن FOUR1.',
    ],
    hints: [
      'وفق معيار NA 10118، دائرة الفرن/الموقد (32A) تتطلب حصراً موصلات L وN وPE بمقطع 6mm² على الأقل.',
      'لا تنسَ رفع معيار القاطع Q2 إلى 32A وإلا سيفصل حرارياً فور مرور تيار الفرن (23.9A).',
    ],
    starter: { comps: L8_STARTER_COMPS, wires: L8_STARTER_WIRES },
    referenceSolution: { comps: L8_SOLUTION_COMPS, wires: L8_SOLUTION_WIRES },
    evaluate(comps, wires, analysis, safety) {
      const wh = comps.find((c) => c.t === 'water_heater');
      const oven = comps.find((c) => c.t === 'oven');
      const qOven = comps.find((c) => c.t === 'mcb' && (c.ratingA ?? 0) >= 32 && analysis.compResults[c.id]?.trippedBy === 'none');
      const whOk = Boolean(wh && analysis.compResults[wh.id]?.active && analysis.compResults[wh.id]?.hasEarth);
      const ovenOk = Boolean(oven && analysis.compResults[oven.id]?.active && analysis.compResults[oven.id]?.hasEarth);

      const ovenWires = oven
        ? wires.filter(
            (w) =>
              (typeof w.a === 'string' && w.a.startsWith(`${oven.id}.`)) ||
              (typeof w.b === 'string' && w.b.startsWith(`${oven.id}.`)),
          )
        : [];
      const ovenGaugeOk = ovenWires.length >= 3 && ovenWires.every((w) => w.gauge >= 6);
      const cleanSafety = safety.criticalCount === 0 && safety.warningCount === 0;

      return makeEval(
        this.id,
        [
          { id: 'wh', label: 'تشغيل سخان الماء وتأريضه على قاطع 20A (≥2.5mm²)', ok: whOk },
          { id: 'q32', label: 'ضبط قاطع الفرن Q2 على معيار 32A دون فصل حراري', ok: Boolean(qOven) },
          { id: 'oven6', label: 'تغذية وتأريض الفرن بموصلات 6mm² على الأقل', ok: ovenOk && ovenGaugeOk },
          { id: 'safe', label: 'خلو التركيب من الأخطاء الحرجة والتحذيرات', ok: cleanSafety },
        ],
        'احترافي! الدوائر المتخصصة (سخان 20A وفرن 32A بمقطع 6mm²) مطابقة بالكامل لمعايير NA 10118.',
        'اضبط القاطع Q2 على 32A ومُرّر أسلاك 6mm² للفرن و2.5mm² لسخان الماء مع التأريض PE.',
      );
    },
  },
];

export function getResidentialLessonById(id: string): ResLessonSpec {
  return RESIDENTIAL_LESSONS.find((l) => l.id === id) ?? RESIDENTIAL_LESSONS[0];
}

export function evaluateResidentialLesson(
  lessonId: string,
  comps: ResComp[],
  wires: ResWire[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
): ResLessonEvaluation {
  const lesson = getResidentialLessonById(lessonId);
  return lesson.evaluate(comps, wires, analysis, safety);
}
