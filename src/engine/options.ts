import type { CompType } from './types';

export const BATTERY_VOLTAGES = [1.5, 3, 4.5, 6, 9, 12] as const;
export const LAMP_VOLTAGES = [3, 4.5, 6, 12] as const;
export const RESISTOR_VALUES = [10, 22, 47, 100, 220, 470, 1000] as const;
export const LOAD_VOLTAGES = [3, 4.5, 6, 9, 12] as const;
export const INDUCTOR_VALUES = [1, 10, 47, 100, 470] as const;
export const INDUCTOR_RESISTANCES = [10, 22, 47, 100] as const;

export const AMMETER_RANGES = [0.01, 0.05, 0.1, 0.5, 1, 3] as const;
export const VOLTMETER_RANGES = [3, 6, 15] as const;

export const COMP_PROP_OPTIONS: Partial<Record<CompType, [string, readonly number[], 'V' | 'R' | 'L']>> = {
  battery: ['توتر المولد (V)', BATTERY_VOLTAGES, 'V'],
  lamp: ['التوتر الاسمي للمصباح (V)', LAMP_VOLTAGES, 'V'],
  resistor: ['قيمة المقاومة (Ω)', RESISTOR_VALUES, 'R'],
  motor: ['التوتر الاسمي للمحرك (V)', LOAD_VOLTAGES, 'V'],
  bell: ['التوتر الاسمي للجرس (V)', LOAD_VOLTAGES, 'V'],
  buzzer: ['التوتر الاسمي للصمام الصوتي (V)', LOAD_VOLTAGES, 'V'],
  relay: ['توتر تشغيل ملف المرحل (V)', LOAD_VOLTAGES, 'V'],
  inductor: ['ذاتية الملف (mH)', INDUCTOR_VALUES, 'L'],
};

export const COMP_EXTRA_OPTIONS: Partial<Record<CompType, [string, readonly number[], 'V' | 'R' | 'L']>> = {
  inductor: ['المقاومة الداخلية للملف (Ω)', INDUCTOR_RESISTANCES, 'R'],
};

/** أقرب قيمة من القائمة عند وجود قيمة مخصصة */
export function nearestOption(value: number, options: readonly number[]): number {
  let best = options[0];
  let bestDist = Math.abs(value - best);
  for (let i = 1; i < options.length; i++) {
    const d = Math.abs(value - options[i]);
    if (d < bestDist) {
      bestDist = d;
      best = options[i];
    }
  }
  return best;
}
