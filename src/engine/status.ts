import type { Comp, SimResult } from './types';

/** هل الدارة مكتملة التركيب وصالحة للعرض الواقعي (بوجود مولد وبلا أقطاب أو أسلاك سائبة وبلا قِصر)؟ */
export function isCircuitComplete(sim: SimResult, comps: Comp[]): boolean {
  const hasBattery = comps.some((c) => c.t === 'battery');
  if (!hasBattery) return false;
  if (sim.loose.length > 0 || sim.dangling > 0) return false;
  return sim.status === 'closed' || sim.status === 'open';
}

/** اختيار أنسب عيار تلقائي لجهاز القياس (أول مجال يغطي القيمة المطلقة) */
export function pickRange(abs: number, ranges: readonly number[]): number {
  if (!ranges.length) return Math.max(1, abs);
  const val = Math.max(0, abs);
  for (let i = 0; i < ranges.length; i++) {
    if (val <= ranges[i]) return ranges[i];
  }
  return ranges[ranges.length - 1];
}
