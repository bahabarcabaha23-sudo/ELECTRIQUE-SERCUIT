import type { Comp, CompResult } from './types';

export const fI = (i: number) => (Math.abs(i) < 1 ? (i * 1000).toFixed(0) + ' mA' : i.toFixed(2) + ' A');
export const fV = (v: number) => Math.abs(v).toFixed(2) + ' V';
export const fVs = (v: number) => (Math.abs(v) < 0.005 ? '0.00 V' : `${v < 0 ? '-' : ''}${Math.abs(v).toFixed(2)} V`);

export const fR = (c: Comp) => {
  switch (c.t) {
    case 'resistor': return `${c.R ?? 100} Ω`;
    case 'inductor': return `${c.R ?? 22} Ω`;
    case 'lamp': return (((c.V ?? 6) ** 2) / 3).toFixed(1) + ' Ω';
    case 'motor': return (((c.V ?? 6) ** 2) / 3).toFixed(1) + ' Ω';
    case 'bell': return (((c.V ?? 6) ** 2) / 2.4).toFixed(1) + ' Ω';
    case 'buzzer': return (((c.V ?? 6) ** 2) / 1.2).toFixed(1) + ' Ω';
    case 'relay': return `${Math.max(20, ((c.V ?? 6) ** 2) / 0.6).toFixed(0)} Ω`;
    case 'switch': return c.on ? '0 Ω' : '∞ Ω';
    case 'ammeter': return '0 Ω';
    case 'voltmeter': return '∞ Ω';
    default: return '—';
  }
};

/** نص القراءة الموحّد بين المخطط والعرض الواقعي (بصيغة LTR متراصة تمنع التداخل) */
export function readingOf(c: Comp, r?: CompResult): string {
  if (!r) return '';
  switch (c.t) {
    case 'battery': return `${c.V} V | ${fI(r.i)}`;
    case 'lamp': return `${fV(r.dv)} | ${fI(r.i)} | ${fR(c)}`;
    case 'motor':
    case 'bell':
    case 'buzzer':
      return `${fV(r.dv)} | ${fI(r.i)}`;
    case 'inductor':
      return `${c.L ?? 10} mH | ${fI(r.i)}`;
    case 'diode':
      return `${fVs(r.dv)} | ${fI(r.i)}`;
    case 'transistor':
      return `${r.active ? 'ON' : 'OFF'} | Ic=${fI(r.i)} | Ib=${fI(r.i2 ?? 0)}`;
    case 'relay':
      return `${r.active ? 'ON' : 'OFF'} | ${fI(r.i)}`;
    case 'resistor': return `${c.R} Ω | ${fV(r.dv)} | ${fI(r.i)}`;
    case 'ammeter': return fI(r.i);
    case 'voltmeter': return fVs(r.dv);
    default: return '';
  }
}
