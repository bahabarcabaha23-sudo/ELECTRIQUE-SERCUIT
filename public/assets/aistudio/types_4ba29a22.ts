export type CompType = 'battery' | 'lamp' | 'switch' | 'resistor' | 'ammeter' | 'voltmeter';
export type Pt = [number, number];
/** نهاية سلك: قطب عنصر "id.0" / "id.1" أو نقطة حرة [x,y] */
export type End = string | Pt;
export interface Comp { id: string; t: CompType; x: number; y: number; r: number; V?: number; R?: number; on?: boolean }
export interface Wire { a: End; b: End; corner?: 'hv' | 'vh' }
export interface CompResult { i: number; dv: number; o: number }
export type Status = 'empty' | 'no-source' | 'short' | 'open' | 'closed';
export interface SimResult {
  status: Status; mainI: number; results: Record<string, CompResult>;
  joined: Record<string, boolean>; rootOf: (k: string) => string;
  openSwitch: boolean; hasVoltmeter: boolean; shortAmmeter: boolean;
  overvolt: string[]; reversed: string[]; loose: string[]; dangling: number;
}
export const DEFAULTS: Record<CompType, Partial<Comp>> = {
  battery: { V: 4.5 }, lamp: { V: 6 }, switch: { on: false }, resistor: { R: 100 }, ammeter: {}, voltmeter: {},
};
export const NAMES: Record<CompType | 'wire' | 'wire-l', string> = {
  wire: 'سلك توصيل', 'wire-l': 'سلك بزاوية قائمة', battery: 'مولد (بطارية)', lamp: 'مصباح', switch: 'قاطعة',
  resistor: 'مقاومة', ammeter: 'أمبيرمتر', voltmeter: 'فولطمتر',
};
