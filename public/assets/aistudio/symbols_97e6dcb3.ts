import type { CompType } from '../engine/types';
const S = '#334155', P = '#4f46e5';
const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="216" height="100" viewBox="-54 -25 108 50"><g fill="none" stroke="${S}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
const meter = (l: string) => `<path d="M-50 0H-20M20 0H50"/><circle r="20" fill="#fff"/><text y="7" text-anchor="middle" font-size="22" font-weight="800" font-family="Tahoma,sans-serif" fill="${P}" stroke="none">${l}</text>`;
/** الرموز الكهربائية بصيغة SVG — تُستعمل في الألواح (React) وكنسيج في PixiJS */
export const SYMBOLS: Record<string, string> = {
  wire: wrap(`<path d="M-45 0H45" stroke-width="4"/><circle cx="-45" r="4.5" fill="${P}" stroke="none"/><circle cx="45" r="4.5" fill="${P}" stroke="none"/>`),
  'wire-l': wrap(`<path d="M-40-14H8V14" stroke-width="4"/><circle cx="-40" cy="-14" r="4.5" fill="${P}" stroke="none"/><circle cx="8" cy="14" r="4.5" fill="${P}" stroke="none"/>`),
  battery: wrap('<path d="M-50 0H-8M8 0H50M8-20V20"/><path d="M-8-11V11" stroke-width="7"/>'),
  lamp: wrap('<path d="M-50 0H-20M20 0H50M-14-14L14 14M14-14L-14 14"/><circle r="20"/>'),
  'switch-off': wrap(`<path d="M-50 0H-26M26 0H50"/><circle cx="-26" r="4.5" fill="#fff"/><circle cx="26" r="4.5" fill="#fff"/><path d="M-26 0L20-24" stroke="${P}" stroke-width="4.5"/>`),
  'switch-on': wrap(`<path d="M-50 0H-26M26 0H50"/><circle cx="-26" r="4.5" fill="#fff"/><circle cx="26" r="4.5" fill="#fff"/><path d="M-26 0L26 0" stroke="${P}" stroke-width="4.5"/>`),
  resistor: wrap('<path d="M-50 0H-26M26 0H50"/><rect x="-26" y="-10" width="52" height="20" rx="4" fill="#fff"/>'),
  ammeter: wrap(meter('A')),
  voltmeter: wrap(meter('V')),
};
export const symbolKey = (t: CompType | 'wire' | 'wire-l', on = false) => (t === 'switch' ? (on ? 'switch-on' : 'switch-off') : t);
export const symbolUrl = (key: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYMBOLS[key]);
