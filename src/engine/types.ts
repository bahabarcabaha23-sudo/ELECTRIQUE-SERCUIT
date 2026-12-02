export type CompType =
  | 'battery'
  | 'lamp'
  | 'switch'
  | 'resistor'
  | 'ammeter'
  | 'voltmeter'
  | 'buzzer'
  | 'motor'
  | 'transistor'
  | 'diode'
  | 'inductor'
  | 'relay'
  | 'bell';
export type ToolMode = 'select' | 'wire';
export type Pt = [number, number];
/** نهاية سلك: قطب عنصر "id.0" / "id.1" / "id.2" / "id.3" أو نقطة حرة [x,y] */
export type End = string | Pt;
export interface Comp {
  id: string;
  t: CompType;
  x: number;
  y: number;
  r: number;
  V?: number;
  R?: number;
  L?: number;
  on?: boolean;
}
export interface Wire { a: End; b: End; corner?: 'hv' | 'vh' }
export interface CompResult {
  i: number;
  dv: number;
  o: number;
  active?: boolean;
  /** التيار الخارج من كل قطب نحو الأسلاك (لتحقيق قانون كيرشوف في العناصر متعددة الأقطاب) */
  termI?: number[];
  /** قراءة ثانوية (مثل تيار القاعدة في الترانزستور أو تيار التماس في المرحل) */
  i2?: number;
  /** توتر ثانوي (مثل V_BE في الترانزستور أو توتر التماس في المرحل) */
  dv2?: number;
}
export type Status = 'empty' | 'no-source' | 'short' | 'open' | 'closed';
export interface SimResult {
  status: Status; mainI: number; results: Record<string, CompResult>;
  joined: Record<string, boolean>; rootOf: (k: string) => string;
  openSwitch: boolean; hasVoltmeter: boolean; shortAmmeter: boolean;
  overvolt: string[]; reversed: string[]; loose: string[]; dangling: number;
}
export const DEFAULTS: Record<CompType, Partial<Comp>> = {
  battery: { V: 4.5 },
  lamp: { V: 6 },
  switch: { on: false },
  resistor: { R: 100 },
  ammeter: {},
  voltmeter: {},
  buzzer: { V: 6 },
  motor: { V: 6 },
  transistor: {},
  diode: {},
  inductor: { L: 10, R: 22 },
  relay: { V: 6 },
  bell: { V: 6 },
};
export const NAMES: Record<CompType | 'wire' | 'wire-l', string> = {
  wire: 'سلك توصيل',
  'wire-l': 'سلك بزاوية قائمة',
  battery: 'مولد (بطارية)',
  lamp: 'مصباح',
  switch: 'قاطعة',
  resistor: 'مقاومة',
  ammeter: 'أمبيرمتر',
  voltmeter: 'فولطمتر',
  buzzer: 'صمام صوتي',
  motor: 'محرك كهربائي',
  transistor: 'ترانزستور',
  diode: 'صمام ثنائي',
  inductor: 'ملف كهربائي',
  relay: 'مرحل كهربائي',
  bell: 'جرس كهربائي',
};
