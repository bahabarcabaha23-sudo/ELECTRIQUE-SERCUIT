export interface ColorBand {
  digit: number;
  nameAr: string;
  hex: string;
}

const DIGIT_BANDS: ColorBand[] = [
  { digit: 0, nameAr: 'أسود', hex: '#1e293b' },
  { digit: 1, nameAr: 'بني', hex: '#78350f' },
  { digit: 2, nameAr: 'أحمر', hex: '#dc2626' },
  { digit: 3, nameAr: 'برتقالي', hex: '#f97316' },
  { digit: 4, nameAr: 'أصفر', hex: '#eab308' },
  { digit: 5, nameAr: 'أخضر', hex: '#16a34a' },
  { digit: 6, nameAr: 'أزرق', hex: '#2563eb' },
  { digit: 7, nameAr: 'بنفسجي', hex: '#7c3aed' },
  { digit: 8, nameAr: 'رمادي', hex: '#64748b' },
  { digit: 9, nameAr: 'أبيض', hex: '#f8fafc' },
];

const GOLD_BAND: ColorBand = { digit: -1, nameAr: 'ذهبي', hex: '#d4a017' };

/** حساب حلقات الألوان الأربع للمقاومة الكربونية (±5%): رقمان + معامل الضرب + ذهبي */
export function colorBands(R: number): [ColorBand, ColorBand, ColorBand, ColorBand] {
  const safeR = Number.isFinite(R) && R > 0 ? R : 10;
  let val = Math.round(safeR);
  if (val < 10) val = 10;
  let mult = 0;
  while (val >= 100 && mult < 9) {
    val = Math.round(val / 10);
    mult++;
  }
  const d1 = Math.min(9, Math.max(0, Math.floor(val / 10)));
  const d2 = Math.min(9, Math.max(0, val % 10));
  return [DIGIT_BANDS[d1], DIGIT_BANDS[d2], DIGIT_BANDS[mult], GOLD_BAND];
}
