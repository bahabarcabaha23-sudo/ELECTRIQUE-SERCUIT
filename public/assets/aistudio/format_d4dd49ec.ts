import type { Comp } from './types';
export const fI = (i: number) => (Math.abs(i) < 1 ? (i * 1000).toFixed(0) + ' mA' : i.toFixed(2) + ' A');
export const fV = (v: number) => Math.abs(v).toFixed(2) + ' V';
export const fR = (c: Comp) =>
  c.t === 'resistor' ? `${c.R ?? 100} Ω` : c.t === 'lamp' ? (((c.V ?? 6) ** 2) / 3).toFixed(1) + ' Ω'
  : c.t === 'switch' ? (c.on ? '0 Ω' : '∞ Ω') : c.t === 'ammeter' ? '0 Ω' : c.t === 'voltmeter' ? '∞ Ω' : '—';
