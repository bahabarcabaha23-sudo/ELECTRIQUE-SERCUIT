import { CONDUCTOR_META } from '../../engine/residential/catalog';
import type { ConductorRole, ResCompType } from '../../engine/residential/types';

const INK = '#18324B';
const PHASE = CONDUCTOR_META.L.colorHex;
const NEUTRAL = CONDUCTOR_META.N.colorHex;
const EARTH = CONDUCTOR_META.PE.colorHex;
const SW = CONDUCTOR_META.SW.colorHex;

const toUrl = (svg: string): string => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const wrapBoard = (w: number, h: number, inner: string): string =>
  toUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="${-w / 2} ${-h / 2} ${w} ${h}"><g fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`,
  );

const wrapThumb = (inner: string): string =>
  toUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><g fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`,
  );

const breakerSvg = (badge: string, accent: string, closed: boolean): string =>
  wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-30M-50 25H-30" stroke="${INK}" stroke-width="2.6"/>` +
      `<path d="M30 -25H50M30 25H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-30" y="-34" width="60" height="68" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>` +
      `<rect x="-30" y="-34" width="60" height="14" rx="4" fill="${accent}" stroke="none"/>` +
      `<text x="0" y="-23" font-family="Arial,sans-serif" font-size="9.5" font-weight="800" fill="#FFFFFF" text-anchor="middle" stroke="none">${badge}</text>` +
      `<path d="M-14 -6H-4${closed ? 'L10 -6' : 'L6 -15'}M10 -6H16" stroke="${PHASE}" stroke-width="2.4"/>` +
      `<path d="M-14 14H-4${closed ? 'L10 14' : 'L6 5'}M10 14H16" stroke="${NEUTRAL}" stroke-width="2.4"/>` +
      `<rect x="-8" y="21" width="16" height="8" rx="2" fill="${closed ? '#16a34a' : '#dc2626'}" stroke="none"/>`,
  );

export const RES_BOARD_SYMBOLS: Record<string, string> = {
  supply: wrapBoard(
    112,
    84,
    `<rect x="-42" y="-34" width="68" height="68" rx="7" fill="#EFF6FF" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M26 -25H50" stroke="${PHASE}" stroke-width="3"/>` +
      `<path d="M26 0H50" stroke="${NEUTRAL}" stroke-width="3"/>` +
      `<path d="M26 25H50" stroke="${EARTH}" stroke-width="3"/>` +
      `<text x="-8" y="-12" font-family="Arial,sans-serif" font-size="11" font-weight="800" fill="${INK}" text-anchor="middle" stroke="none">230V~</text>` +
      `<text x="-8" y="6" font-family="Arial,sans-serif" font-size="9.5" font-weight="700" fill="#475569" text-anchor="middle" stroke="none">50Hz</text>` +
      `<path d="M-18 20h20M-14 24h12M-10 28h4" stroke="${EARTH}" stroke-width="2"/>`,
  ),
  'main_breaker-on': breakerSvg('MAIN', '#1e293b', true),
  'main_breaker-off': breakerSvg('MAIN', '#1e293b', false),
  'rcd-on': breakerSvg('DDR 30mA', '#4f46e5', true),
  'rcd-off': breakerSvg('DDR 30mA', '#4f46e5', false),
  'mcb-on': breakerSvg('MCB', '#0284c7', true),
  'mcb-off': breakerSvg('MCB', '#0284c7', false),
  n_bar: wrapBoard(
    116,
    54,
    `<path d="M-50 0H-38M38 0H50M-25 14V25M25 14V25" stroke="${NEUTRAL}" stroke-width="2.6"/>` +
      `<rect x="-38" y="-14" width="76" height="28" rx="5" fill="#DBEAFE" stroke="${NEUTRAL}" stroke-width="2.4"/>` +
      `<circle cx="-25" cy="0" r="3.5" fill="#1D4ED8" stroke="none"/><circle cx="-8" cy="0" r="3.5" fill="#1D4ED8" stroke="none"/>` +
      `<circle cx="9" cy="0" r="3.5" fill="#1D4ED8" stroke="none"/><circle cx="25" cy="0" r="3.5" fill="#1D4ED8" stroke="none"/>`,
  ),
  pe_bar: wrapBoard(
    116,
    54,
    `<path d="M-50 0H-38M38 0H50M-25 14V25M25 14V25" stroke="${EARTH}" stroke-width="2.6"/>` +
      `<rect x="-38" y="-14" width="76" height="28" rx="5" fill="#DCFCE7" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<circle cx="-25" cy="0" r="3.5" fill="#15803D" stroke="none"/><circle cx="-8" cy="0" r="3.5" fill="#15803D" stroke="none"/>` +
      `<circle cx="9" cy="0" r="3.5" fill="#15803D" stroke="none"/><circle cx="25" cy="0" r="3.5" fill="#15803D" stroke="none"/>`,
  ),
  junction_box: wrapBoard(
    84,
    84,
    `<path d="M-50 0H-28M28 0H50M0 -50V-28M0 28V50" stroke="#64748b" stroke-width="2.6"/>` +
      `<rect x="-28" y="-28" width="56" height="56" rx="8" fill="#F8FAFC" stroke="${INK}" stroke-width="2.4"/>` +
      `<circle cx="0" cy="0" r="14" fill="#E2E8F0" stroke="#64748B" stroke-width="1.8" stroke-dasharray="4 3"/>` +
      `<circle cx="-12" cy="0" r="2.8" fill="${PHASE}" stroke="none"/><circle cx="12" cy="0" r="2.8" fill="${NEUTRAL}" stroke="none"/><circle cx="0" cy="12" r="2.8" fill="${EARTH}" stroke="none"/>`,
  ),
  conduit: wrapBoard(
    108,
    44,
    `<path d="M-50 0H-36M36 0H50" stroke="#64748b" stroke-width="2.4"/>` +
      `<rect x="-36" y="-11" width="72" height="22" rx="11" fill="#F1F5F9" stroke="#64748b" stroke-width="2.2" stroke-dasharray="5 3"/>` +
      `<path d="M-24 0H24" stroke="#94a3b8" stroke-width="1.6"/>`,
  ),
  'switch_1way-off': wrapBoard(
    108,
    60,
    `<path d="M-50 0H-22M22 0H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-20" width="48" height="40" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>` +
      `<path d="M-16 4L14 -10" stroke="${SW}" stroke-width="3"/>` +
      `<circle cx="-16" cy="4" r="3" fill="${PHASE}" stroke="none"/><circle cx="16" cy="4" r="3" fill="${SW}" stroke="none"/>`,
  ),
  'switch_1way-on': wrapBoard(
    108,
    60,
    `<path d="M-50 0H-22M22 0H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-20" width="48" height="40" rx="6" fill="#FFF7ED" stroke="${SW}" stroke-width="2.2"/>` +
      `<path d="M-16 2H16" stroke="${SW}" stroke-width="3.2"/>` +
      `<circle cx="-16" cy="2" r="3" fill="${PHASE}" stroke="none"/><circle cx="16" cy="2" r="3" fill="${SW}" stroke="none"/>`,
  ),
  'switch_2way-A': wrapBoard(
    112,
    84,
    `<path d="M-50 0H-24M24 -25H50M24 25H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-32" width="48" height="64" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>` +
      `<path d="M-15 0L14 -20" stroke="${SW}" stroke-width="3"/>` +
      `<circle cx="-15" cy="0" r="3" fill="${PHASE}" stroke="none"/><circle cx="15" cy="-20" r="3" fill="${SW}" stroke="none"/><circle cx="15" cy="20" r="3" fill="#94a3b8" stroke="none"/>`,
  ),
  'switch_2way-B': wrapBoard(
    112,
    84,
    `<path d="M-50 0H-24M24 -25H50M24 25H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-32" width="48" height="64" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>` +
      `<path d="M-15 0L14 20" stroke="${SW}" stroke-width="3"/>` +
      `<circle cx="-15" cy="0" r="3" fill="${PHASE}" stroke="none"/><circle cx="15" cy="-20" r="3" fill="#94a3b8" stroke="none"/><circle cx="15" cy="20" r="3" fill="${SW}" stroke="none"/>`,
  ),
  'switch_intermediate-off': wrapBoard(
    112,
    84,
    `<path d="M-50 -25H-24M-50 25H-24M24 -25H50M24 25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<rect x="-24" y="-32" width="48" height="64" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>` +
      `<path d="M-16 -18H16M-16 18H16" stroke="${SW}" stroke-width="2.8"/>` +
      `<circle cx="-16" cy="-18" r="2.8" fill="${SW}" stroke="none"/><circle cx="16" cy="-18" r="2.8" fill="${SW}" stroke="none"/>` +
      `<circle cx="-16" cy="18" r="2.8" fill="${SW}" stroke="none"/><circle cx="16" cy="18" r="2.8" fill="${SW}" stroke="none"/>` +
      `<text x="0" y="3" font-family="Arial,sans-serif" font-size="8.5" font-weight="800" fill="#64748b" text-anchor="middle" stroke="none">PERM =</text>`,
  ),
  'switch_intermediate-on': wrapBoard(
    112,
    84,
    `<path d="M-50 -25H-24M-50 25H-24M24 -25H50M24 25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<rect x="-24" y="-32" width="48" height="64" rx="6" fill="#FFF7ED" stroke="${SW}" stroke-width="2.2"/>` +
      `<path d="M-16 -18L16 18M-16 18L16 -18" stroke="${SW}" stroke-width="2.8"/>` +
      `<circle cx="-16" cy="-18" r="2.8" fill="${SW}" stroke="none"/><circle cx="16" cy="-18" r="2.8" fill="${SW}" stroke="none"/>` +
      `<circle cx="-16" cy="18" r="2.8" fill="${SW}" stroke="none"/><circle cx="16" cy="18" r="2.8" fill="${SW}" stroke="none"/>`,
  ),
  'push_button-off': wrapBoard(
    108,
    60,
    `<path d="M-50 0H-22M22 0H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-20" width="48" height="40" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>` +
      `<path d="M-16 5H-6M6 5H16M-8 -5H8M0 -13V-5" stroke="${SW}" stroke-width="2.6"/>` +
      `<circle cx="0" cy="-14" r="3" fill="${SW}" stroke="none"/>`,
  ),
  'push_button-on': wrapBoard(
    108,
    60,
    `<path d="M-50 0H-22M22 0H50" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="-24" y="-20" width="48" height="40" rx="6" fill="#FFF7ED" stroke="${SW}" stroke-width="2.4"/>` +
      `<path d="M-16 4H16M0 -10V4" stroke="${SW}" stroke-width="3"/>` +
      `<circle cx="0" cy="-12" r="3.4" fill="#ea580c" stroke="none"/>`,
  ),
  'teleruptor-off': wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-30M-50 25H-30M30 -25H50M30 25H50" stroke="${INK}" stroke-width="2.5"/>` +
      `<rect x="-30" y="-34" width="60" height="68" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>` +
      `<rect x="-30" y="-34" width="60" height="14" rx="4" fill="#0f766e" stroke="none"/>` +
      `<text x="0" y="-23" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="#FFFFFF" text-anchor="middle" stroke="none">TELERUPT</text>` +
      `<rect x="-20" y="-6" width="14" height="22" rx="2" fill="#F1F5F9" stroke="${INK}" stroke-width="1.8"/>` +
      `<path d="M-6 5H4M4 5L14 -7M14 5H20" stroke="${SW}" stroke-width="2.4"/>` +
      `<rect x="-8" y="21" width="16" height="8" rx="2" fill="#94a3b8" stroke="none"/>`,
  ),
  'teleruptor-on': wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-30M-50 25H-30M30 -25H50M30 25H50" stroke="${INK}" stroke-width="2.5"/>` +
      `<rect x="-30" y="-34" width="60" height="68" rx="6" fill="#ECFDF5" stroke="#0f766e" stroke-width="2.4"/>` +
      `<rect x="-30" y="-34" width="60" height="14" rx="4" fill="#0f766e" stroke="none"/>` +
      `<text x="0" y="-23" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="#FFFFFF" text-anchor="middle" stroke="none">TELERUPT</text>` +
      `<rect x="-20" y="-6" width="14" height="22" rx="2" fill="#CCFBF1" stroke="#0f766e" stroke-width="1.8"/>` +
      `<path d="M-6 5H20" stroke="${SW}" stroke-width="2.8"/>` +
      `<rect x="-8" y="21" width="16" height="8" rx="2" fill="#16a34a" stroke="none"/>`,
  ),
  'timer_stair-off': wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-30M-50 25H-30M30 -25H50M30 25H50" stroke="${INK}" stroke-width="2.5"/>` +
      `<rect x="-30" y="-34" width="60" height="68" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>` +
      `<rect x="-30" y="-34" width="60" height="14" rx="4" fill="#7c3aed" stroke="none"/>` +
      `<text x="0" y="-23" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="#FFFFFF" text-anchor="middle" stroke="none">MINUTERIE</text>` +
      `<circle cx="-11" cy="5" r="10" fill="#F5F3FF" stroke="#7c3aed" stroke-width="1.8"/>` +
      `<path d="M-11 -1V5H-7M4 5L14 -7M14 5H20" stroke="${SW}" stroke-width="2.2"/>` +
      `<rect x="-8" y="21" width="16" height="8" rx="2" fill="#94a3b8" stroke="none"/>`,
  ),
  'timer_stair-on': wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-30M-50 25H-30M30 -25H50M30 25H50" stroke="${INK}" stroke-width="2.5"/>` +
      `<rect x="-30" y="-34" width="60" height="68" rx="6" fill="#F5F3FF" stroke="#7c3aed" stroke-width="2.4"/>` +
      `<rect x="-30" y="-34" width="60" height="14" rx="4" fill="#7c3aed" stroke="none"/>` +
      `<text x="0" y="-23" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="#FFFFFF" text-anchor="middle" stroke="none">MINUTERIE</text>` +
      `<circle cx="-11" cy="5" r="10" fill="#EDE9FE" stroke="#7c3aed" stroke-width="1.8"/>` +
      `<path d="M-11 -1V5H-7M3 5H20" stroke="${SW}" stroke-width="2.8"/>` +
      `<rect x="-8" y="21" width="16" height="8" rx="2" fill="#16a34a" stroke="none"/>`,
  ),
  lamp: wrapBoard(
    108,
    76,
    `<path d="M-50 -25H-14M14 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 18V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<circle cx="0" cy="-6" r="21" fill="#FEF9C3" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-12 -18L12 6M12 -18L-12 6" stroke="#d97706" stroke-width="2.2"/>`,
  ),
  socket: wrapBoard(
    112,
    84,
    `<path d="M-50 -25H-24M24 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 24V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<rect x="-24" y="-32" width="48" height="56" rx="8" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>` +
      `<circle cx="0" cy="-4" r="16" fill="#F1F5F9" stroke="${INK}" stroke-width="2"/>` +
      `<circle cx="-7" cy="-4" r="2.8" fill="${PHASE}" stroke="none"/><circle cx="7" cy="-4" r="2.8" fill="${NEUTRAL}" stroke="none"/>` +
      `<line x1="0" y1="-17" x2="0" y2="-11" stroke="${EARTH}" stroke-width="2.6"/>`,
  ),
  water_heater: wrapBoard(
    114,
    84,
    `<path d="M-50 -25H-22M22 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 28V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<rect x="-22" y="-34" width="44" height="62" rx="14" fill="#EFF6FF" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-8 -8C-8 -16 8 -16 8 -8C8 -2 -8 2 -8 9C-8 16 8 16 8 9" stroke="#ea580c" stroke-width="2.5"/>` +
      `<circle cx="0" cy="-23" r="2.5" fill="#dc2626" stroke="none"/>`,
  ),
  washer: wrapBoard(
    114,
    84,
    `<path d="M-50 -25H-24M24 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 26V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<rect x="-24" y="-32" width="48" height="58" rx="6" fill="#F8FAFC" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-24 -19H24" stroke="${INK}" stroke-width="1.8"/>` +
      `<circle cx="14" cy="-25" r="2.5" fill="#2563eb" stroke="none"/>` +
      `<circle cx="0" cy="4" r="14" fill="#DBEAFE" stroke="${INK}" stroke-width="2"/>` +
      `<path d="M-10 5Q-4 0 0 5T10 5" stroke="#0284c7" stroke-width="2"/>`,
  ),
  ac_unit: wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-34M34 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 16V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<rect x="-34" y="-32" width="68" height="44" rx="7" fill="#F0F9FF" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-24 -6H24M-20 2H20" stroke="#0284c7" stroke-width="2"/>` +
      `<path d="M-14 20L-18 30M0 20V32M14 20L18 30" stroke="#38bdf8" stroke-width="2"/>`,
  ),
  oven: wrapBoard(
    116,
    84,
    `<path d="M-50 -25H-28M28 -25H50" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M0 26V50" stroke="${EARTH}" stroke-width="2.4"/>` +
      `<rect x="-28" y="-32" width="56" height="58" rx="6" fill="#FFF7ED" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-28 -18H28" stroke="${INK}" stroke-width="1.8"/>` +
      `<circle cx="-14" cy="-25" r="2.2" fill="#dc2626" stroke="none"/><circle cx="-4" cy="-25" r="2.2" fill="#dc2626" stroke="none"/>` +
      `<rect x="-18" y="-10" width="36" height="28" rx="3" fill="#FED7AA" stroke="${INK}" stroke-width="1.8"/>` +
      `<text x="0" y="8" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="#9a3412" text-anchor="middle" stroke="none">32A</text>`,
  ),
};

export function resBoardSymbolKey(t: ResCompType, on?: boolean, way?: 'A' | 'B'): string {
  if (
    t === 'main_breaker' ||
    t === 'rcd' ||
    t === 'mcb' ||
    t === 'switch_1way' ||
    t === 'switch_intermediate' ||
    t === 'push_button' ||
    t === 'teleruptor' ||
    t === 'timer_stair'
  ) {
    return `${t}-${on ? 'on' : 'off'}`;
  }
  if (t === 'switch_2way') {
    return `switch_2way-${way === 'B' ? 'B' : 'A'}`;
  }
  return t;
}

export function resPaletteIconUrl(t: ResCompType): string {
  const key = resBoardSymbolKey(t, t === 'main_breaker' || t === 'rcd' || t === 'mcb', 'A');
  return RES_BOARD_SYMBOLS[key] ?? RES_BOARD_SYMBOLS[t];
}

export function resWireToolIconUrl(role: ConductorRole): string {
  const col = CONDUCTOR_META[role].colorHex;
  return wrapThumb(
    `<path d="M7 28C14 28 16 16 22 16C28 16 30 28 37 28" stroke="${col}" stroke-width="3.6"/>` +
      `<circle cx="7" cy="28" r="3.2" fill="${col}" stroke="#FFFFFF" stroke-width="1.2"/>` +
      `<circle cx="37" cy="28" r="3.2" fill="${col}" stroke="#FFFFFF" stroke-width="1.2"/>` +
      `<text x="22" y="12" font-family="Arial,sans-serif" font-size="9.5" font-weight="800" fill="${col}" text-anchor="middle" stroke="none">${role}</text>`,
  );
}
