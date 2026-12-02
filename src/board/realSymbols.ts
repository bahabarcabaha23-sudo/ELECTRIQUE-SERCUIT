import { Texture } from 'pixi.js';
import type { Comp } from '../engine/types';
import { colorBands } from '../engine/colorCode';
import {
  BATTERY_VOLTAGES,
  LAMP_VOLTAGES,
  LOAD_VOLTAGES,
  RESISTOR_VALUES,
  nearestOption,
} from '../engine/options';

/** غلاف موحد لرسومات الأجهزة الواقعية (مقياس 2x: 116×76 وحدة منطقية عند scale=0.5، قطبا الجهاز عند ±50) */
const wrapReal = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" width="232" height="152" viewBox="-58 -38 116 76">${inner}</svg>`;

/** غلاف موسّع للعناصر ثلاثية ورباعية الأقطاب (116×116 وحدة منطقية عند scale=0.5) */
const wrapRealTall = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" width="232" height="232" viewBox="-58 -58 116 116">${inner}</svg>`;

function batterySvg(v: number): string {
  const leads =
    `<path d="M-50 0H-34" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M34 0H50" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>`;

  if (v === 9) {
    return wrapReal(
      leads +
        `<rect x="-32" y="-22" width="60" height="44" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>` +
        `<rect x="12" y="-21" width="16" height="42" rx="3" fill="#d97706"/>` +
        `<rect x="-26" y="-16" width="34" height="32" rx="3" fill="#0f172a"/>` +
        `<circle cx="31" cy="-9" r="3.5" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>` +
        `<circle cx="31" cy="9" r="3.5" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>` +
        `<path d="M28 0H35" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>` +
        `<text x="-9" y="4.5" text-anchor="middle" font-size="13" font-weight="800" font-family="Arial,sans-serif" fill="#f8fafc">9V</text>`,
    );
  }

  if (v === 12) {
    return wrapReal(
      leads +
        `<rect x="-35" y="-27" width="70" height="54" rx="6" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>` +
        `<rect x="-30" y="-22" width="60" height="44" rx="4" fill="#1e293b"/>` +
        `<rect x="-22" y="-16" width="44" height="17" rx="3" fill="#052e16" stroke="#475569" stroke-width="1.2"/>` +
        `<text x="0" y="-4" text-anchor="middle" font-size="11.5" font-weight="800" font-family="monospace" fill="#4ade80">12.0 V</text>` +
        `<circle cx="-18" cy="11" r="4.5" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>` +
        `<circle cx="18" cy="11" r="4.5" fill="#dc2626" stroke="#fca5a5" stroke-width="1.5"/>` +
        `<circle cx="0" cy="11" r="2.6" fill="#22c55e"/>` +
        `<text x="-18" y="21" text-anchor="middle" font-size="7" font-weight="700" font-family="Arial,sans-serif" fill="#cbd5e1">−</text>` +
        `<text x="18" y="21" text-anchor="middle" font-size="7" font-weight="700" font-family="Arial,sans-serif" fill="#fca5a5">+</text>`,
    );
  }

  const count = Math.max(1, Math.min(4, Math.round(v / 1.5)));
  const cellH = count <= 2 ? 12 : 9.5;
  const gap = 2;
  const totalH = count * cellH + (count - 1) * gap;
  const startY = -totalH / 2;
  const cells = Array.from({ length: count }, (_, idx) => {
    const cy = startY + idx * (cellH + gap);
    return (
      `<rect x="-25" y="${cy}" width="46" height="${cellH}" rx="2.5" fill="#0f766e" stroke="#115e59" stroke-width="1"/>` +
      `<rect x="11" y="${cy}" width="10" height="${cellH}" rx="1.5" fill="#d97706"/>` +
      `<rect x="21" y="${cy + cellH * 0.25}" width="3.5" height="${cellH * 0.5}" rx="1" fill="#cbd5e1"/>`
    );
  }).join('');

  return wrapReal(
    leads +
      `<rect x="-34" y="${startY - 5}" width="68" height="${totalH + 10}" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>` +
      `<path d="M-31 -4l4 4-4 4" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>` +
      `<rect x="26" y="${startY - 2}" width="4" height="${totalH + 4}" rx="1" fill="#f59e0b"/>` +
      cells +
      `<rect x="-15" y="-7.5" width="26" height="15" rx="3" fill="#0f172a" fill-opacity="0.82"/>` +
      `<text x="-2" y="3.5" text-anchor="middle" font-size="9.5" font-weight="800" font-family="Arial,sans-serif" fill="#fef08a">${v}V</text>`,
  );
}

function lampSvg(v: number): string {
  return wrapReal(
    `<g>` +
      `<path d="M0-30c-11.5 0-19 8-19 18.5 0 7 4 12.2 8.5 16.5 2 2 3 4.2 3 6.8h15c0-2.6 1-4.8 3-6.8C15 .7 19-4.5 19-11.5 19-22 11.5-30 0-30Z" fill="#fef9c3" fill-opacity="0.92" stroke="#64748b" stroke-width="2"/>` +
      `<path d="M-11-21c2.5-3 6-4.5 9-4.5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/>` +
      `<path d="M-5 11V-6l5 4 5-4V11" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="-10" y="11" width="20" height="14" rx="2" fill="#cbd5e1" stroke="#475569" stroke-width="1.6"/>` +
      `<path d="M-9.5 15h19M-9.5 19h19M-7 25h14" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>` +
      `<rect x="-14" y="25" width="28" height="10" rx="2.5" fill="#1e293b"/>` +
      `<text x="0" y="32.5" text-anchor="middle" font-size="8" font-weight="800" font-family="Arial,sans-serif" fill="#fde047">${v}V</text>` +
    `</g>`,
  );
}

function switchSvg(on: boolean): string {
  const leads = `<path d="M-50 0H-24M24 0H50" stroke="#b45309" stroke-width="3.2" stroke-linecap="round"/>`;
  const base =
    `<rect x="-34" y="-12" width="68" height="24" rx="4" fill="#334155" stroke="#0f172a" stroke-width="2"/>` +
    `<rect x="-27" y="-5" width="8" height="10" rx="1.5" fill="#d97706"/>` +
    `<rect x="19" y="-5" width="8" height="10" rx="1.5" fill="#d97706"/>` +
    `<circle cx="-23" cy="0" r="2.8" fill="#fef3c7"/>` +
    `<circle cx="23" cy="0" r="2.8" fill="#fef3c7"/>`;

  const blade = on
    ? `<path d="M-23 0H24" stroke="#f59e0b" stroke-width="4.2" stroke-linecap="round"/>` +
      `<rect x="20" y="-4" width="13" height="8" rx="3" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.2"/>`
    : `<path d="M-23 0L13-22" stroke="#f59e0b" stroke-width="4.2" stroke-linecap="round"/>` +
      `<rect x="10" y="-27" width="12" height="8" rx="3" transform="rotate(-31 16 -23)" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.2"/>`;

  return wrapReal(leads + base + blade);
}

function resistorSvg(r: number): string {
  const bands = colorBands(r);
  const bx = [-15, -6, 3, 14];
  const bandRects = bands
    .map(
      (b, idx) =>
        `<rect x="${bx[idx]}" y="-10" width="4.5" height="20" rx="0.8" fill="${b.hex}" stroke="#0f172a" stroke-opacity="0.22" stroke-width="0.6"/>`,
    )
    .join('');

  return wrapReal(
    `<path d="M-50 0H-28M28 0H50" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="M-28-8c0-3 3-5 6-5h8c2 0 4 1.5 6 1.5h16c2 0 4-1.5 6-1.5h8c3 0 6 2 6 5v16c0 3-3 5-6 5h-8c-2 0-4-1.5-6-1.5H-8c-2 0-4 1.5-6 1.5h-8c-3 0-6-2-6-5V-8Z" fill="#f3dcb3" stroke="#78350f" stroke-width="2"/>` +
      bandRects +
      `<path d="M-21-9h42" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>`,
  );
}

function meterSvg(): string {
  return wrapReal(
    `<rect x="-36" y="-33" width="72" height="66" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="2.2"/>` +
      `<rect x="-30" y="-28" width="60" height="34" rx="5" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/>` +
      `<rect x="-24" y="10" width="48" height="14" rx="3" fill="#0f172a" stroke="#475569" stroke-width="1.2"/>` +
      `<circle cx="-18" cy="29" r="3.6" fill="#dc2626" stroke="#fca5a5" stroke-width="1"/>` +
      `<circle cx="18" cy="29" r="3.6" fill="#0f172a" stroke="#94a3b8" stroke-width="1"/>`,
  );
}

function motorSvg(v: number): string {
  return wrapReal(
    `<path d="M-50 0H-34M34 0H50" stroke="#475569" stroke-width="3.4" stroke-linecap="round"/>` +
      `<rect x="-34" y="-22" width="10" height="44" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="1.8"/>` +
      `<rect x="-26" y="-20" width="52" height="40" rx="5" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>` +
      `<rect x="-24" y="-17" width="48" height="8" rx="2" fill="#f8fafc" fill-opacity="0.55"/>` +
      `<rect x="-10" y="-7" width="20" height="14" rx="3" fill="#0f172a"/>` +
      `<text x="0" y="4" text-anchor="middle" font-size="11" font-weight="800" font-family="Arial,sans-serif" fill="#38bdf8">M</text>` +
      `<rect x="26" y="-10" width="6" height="20" rx="2" fill="#94a3b8" stroke="#334155" stroke-width="1.4"/>` +
      `<rect x="32" y="-3.5" width="9" height="7" rx="1.5" fill="#64748b" stroke="#1e293b" stroke-width="1.2"/>`,
  );
}

function bellSvg(v: number): string {
  return wrapReal(
    `<rect x="-22" y="14" width="44" height="16" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>` +
      `<path d="M-19-6c0-13 8-22 19-22s19 9 19 22v10H-19Z" fill="#fde047" stroke="#a16207" stroke-width="2"/>` +
      `<path d="M-11-19c2.5-3.5 6-5 10-5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>` +
      `<circle cx="0" cy="-28" r="3" fill="#94a3b8" stroke="#334155" stroke-width="1.4"/>` +
      `<circle cx="-13" cy="23" r="3" fill="#d97706"/>` +
      `<circle cx="13" cy="23" r="3" fill="#d97706"/>` +
      `<text x="0" y="25.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="Arial,sans-serif" fill="#fef08a">${v}V</text>`,
  );
}

function buzzerSvg(v: number): string {
  return wrapReal(
    `<path d="M-50 0H-24M24 0H50" stroke="#475569" stroke-width="3.2" stroke-linecap="round"/>` +
      `<circle cx="0" cy="0" r="24" fill="#1e293b" stroke="#0f172a" stroke-width="2.2"/>` +
      `<circle cx="0" cy="0" r="18" fill="#334155" stroke="#475569" stroke-width="1.2"/>` +
      `<circle cx="0" cy="0" r="9.5" fill="#f59e0b" stroke="#78350f" stroke-width="1.5"/>` +
      `<circle cx="0" cy="0" r="4" fill="#0f172a"/>` +
      `<text x="-13" y="-7" text-anchor="middle" font-size="8" font-weight="800" font-family="Arial,sans-serif" fill="#cbd5e1">+</text>` +
      `<text x="0" y="15.5" text-anchor="middle" font-size="6.8" font-weight="800" font-family="Arial,sans-serif" fill="#e2e8f0">${v}V</text>`,
  );
}

function diodeSvg(): string {
  return wrapReal(
    `<path d="M-50 0H-20M20 0H50" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/>` +
      `<rect x="-20" y="-11" width="40" height="22" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>` +
      `<rect x="8" y="-10.5" width="7" height="21" fill="#e2e8f0"/>` +
      `<path d="M-16-6.5H4" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>`,
  );
}

function inductorSvg(): string {
  return wrapReal(
    `<path d="M-50 0H-28M28 0H50" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/>` +
      `<rect x="-30" y="-9" width="60" height="18" rx="4" fill="#334155" stroke="#0f172a" stroke-width="1.8"/>` +
      `<path d="M-23-11v22M-16-11v22M-9-11v22M-2-11v22M5-11v22M12-11v22M19-11v22M24-11v22" stroke="#d97706" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="M-23-7v4M-16-7v4M-9-7v4M-2-7v4M5-7v4M12-7v4M19-7v4" stroke="#fef3c7" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>`,
  );
}

function transistorSvg(): string {
  return wrapRealTall(
    `<path d="M-50 0H-14" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="M25-50V-14L8-5" fill="none" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M25 50V14L8 5" fill="none" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="-15" y="-17" width="10" height="34" rx="2" fill="#cbd5e1" stroke="#475569" stroke-width="1.6"/>` +
      `<circle cx="-10" cy="-9" r="2.2" fill="#475569"/>` +
      `<rect x="-7" y="-19" width="24" height="38" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>` +
      `<text x="5" y="3" text-anchor="middle" font-size="7.5" font-weight="800" font-family="Arial,sans-serif" fill="#38bdf8">NPN</text>`,
  );
}

function relaySvg(on: boolean): string {
  return wrapRealTall(
    `<path d="M-50-25H-30M-50 25H-30M30-25H50M30 25H50" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/>` +
      `<rect x="-32" y="-36" width="64" height="72" rx="7" fill="#dbeafe" fill-opacity="0.9" stroke="#1e40af" stroke-width="2.2"/>` +
      `<rect x="-26" y="-28" width="22" height="56" rx="4" fill="#b45309" stroke="#78350f" stroke-width="1.6"/>` +
      `<path d="M-23-20h16M-23-12h16M-23-4h16M-23 4h16M-23 12h16M-23 20h16" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>` +
      `<circle cx="0" cy="-26" r="3.2" fill="${on ? '#22c55e' : '#64748b'}" stroke="#0f172a" stroke-width="1"/>` +
      `<circle cx="20" cy="-25" r="3.4" fill="${on ? '#16a34a' : '#f59e0b'}" stroke="#0f172a" stroke-width="1.2"/>` +
      `<circle cx="20" cy="25" r="3.4" fill="#0f172a"/>` +
      (on
        ? `<path d="M20 25V-25" stroke="#16a34a" stroke-width="3.6" stroke-linecap="round"/>`
        : `<path d="M20 25L6-19" stroke="#d97706" stroke-width="3.6" stroke-linecap="round"/>`),
  );
}

export const REAL_SYMBOLS: Record<string, string> = {
  ...Object.fromEntries(BATTERY_VOLTAGES.map((v) => [`battery-${v}`, batterySvg(v)])),
  ...Object.fromEntries(LAMP_VOLTAGES.map((v) => [`lamp-${v}`, lampSvg(v)])),
  ...Object.fromEntries(RESISTOR_VALUES.map((r) => [`resistor-${r}`, resistorSvg(r)])),
  ...Object.fromEntries(LOAD_VOLTAGES.map((v) => [`motor-${v}`, motorSvg(v)])),
  ...Object.fromEntries(LOAD_VOLTAGES.map((v) => [`bell-${v}`, bellSvg(v)])),
  ...Object.fromEntries(LOAD_VOLTAGES.map((v) => [`buzzer-${v}`, buzzerSvg(v)])),
  'switch-off': switchSvg(false),
  'switch-on': switchSvg(true),
  diode: diodeSvg(),
  inductor: inductorSvg(),
  transistor: transistorSvg(),
  'relay-off': relaySvg(false),
  'relay-on': relaySvg(true),
  ammeter: meterSvg(),
  voltmeter: meterSvg(),
};

export function realSymbolKey(c: Comp, active = false): string {
  switch (c.t) {
    case 'battery':
      return `battery-${nearestOption(c.V ?? 4.5, BATTERY_VOLTAGES)}`;
    case 'lamp':
      return `lamp-${nearestOption(c.V ?? 6, LAMP_VOLTAGES)}`;
    case 'resistor':
      return `resistor-${nearestOption(c.R ?? 100, RESISTOR_VALUES)}`;
    case 'motor':
      return `motor-${nearestOption(c.V ?? 6, LOAD_VOLTAGES)}`;
    case 'bell':
      return `bell-${nearestOption(c.V ?? 6, LOAD_VOLTAGES)}`;
    case 'buzzer':
      return `buzzer-${nearestOption(c.V ?? 6, LOAD_VOLTAGES)}`;
    case 'switch':
      return c.on ? 'switch-on' : 'switch-off';
    case 'relay':
      return active ? 'relay-on' : 'relay-off';
    case 'diode':
    case 'inductor':
    case 'transistor':
    case 'ammeter':
    case 'voltmeter':
      return c.t;
  }
}

export const realSymbolUrl = (key: string) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(REAL_SYMBOLS[key]);

export async function preloadRealTextures(): Promise<Record<string, Texture>> {
  const entries = await Promise.all(
    Object.keys(REAL_SYMBOLS).map(async (k) => {
      const img = new Image();
      img.src = realSymbolUrl(k);
      await img.decode();
      return [k, Texture.from(img)] as const;
    }),
  );
  return Object.fromEntries(entries);
}
