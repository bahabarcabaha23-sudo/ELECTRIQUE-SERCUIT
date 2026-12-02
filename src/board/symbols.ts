import type { CompType } from '../engine/types';
import ammeterIconUrl from '../assets/icons/ammeter.svg';
import batteryIconUrl from '../assets/icons/battery.svg';
import bellIconUrl from '../assets/icons/bell.svg';
import buzzerIconUrl from '../assets/icons/buzzer.svg';
import diodeIconUrl from '../assets/icons/diode.svg';
import inductorIconUrl from '../assets/icons/inductor.svg';
import lampIconUrl from '../assets/icons/lamp.svg';
import motorIconUrl from '../assets/icons/motor.svg';
import relayIconUrl from '../assets/icons/relay.svg';
import resistorIconUrl from '../assets/icons/resistor.svg';
import switchOpenIconUrl from '../assets/icons/switch-open.svg';
import switchOnIconUrl from '../assets/icons/switch-on.svg';
import transistorIconUrl from '../assets/icons/transistor.svg';
import voltmeterIconUrl from '../assets/icons/voltmeter.svg';
import wireLIconUrl from '../assets/icons/wire-l.svg';
import wireIconUrl from '../assets/icons/wire.svg';

const INK = '#18324B';
const TEAL = '#14B8A6';
const AMBER = '#F59E0B';

/** غلاف موحد لرموز لوحة PixiJS بمقياس 2x (108x60 وحدة منطقية عند scale=0.5) */
const wrapBoard = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="216" height="120" viewBox="-54 -30 108 60"><g fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;

/** غلاف موسّع للعناصر ثلاثية ورباعية الأقطاب بمقياس 2x (116x116 وحدة منطقية عند scale=0.5) */
const wrapBoardTall = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="232" height="232" viewBox="-58 -58 116 116"><g fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;

const meterBoard = (fill = '#FFFFFF') =>
  `<path d="M-50 0H-16.5M16.5 0H50" stroke-width="2.8"/><circle cx="0" cy="0" r="16.5" fill="${fill}" stroke="${INK}" stroke-width="2.6"/>`;

/** رموز مساحة العمل في PixiJS (تصل أطرافها بدقة إلى localTermPos لمطابقة termPos) */
export const SYMBOLS: Record<string, string> = {
  battery: wrapBoard(
    `<path d="M-50 0H-22M26 0H50" stroke-width="2.8"/>` +
      `<rect x="-22" y="-14" width="42" height="28" rx="5" fill="#E8F7FF" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="20" y="-6.5" width="6" height="13" rx="2" fill="${INK}" stroke="none"/>` +
      `<path d="M-11 -5.5V5.5" stroke="${TEAL}" stroke-width="2.8"/>` +
      `<path d="M8 -5.5V5.5M2.5 0H13.5" stroke="${AMBER}" stroke-width="2.8"/>`,
  ),
  lamp: wrapBoard(
    `<path d="M-50 0H-12.5M12.5 0H50" stroke-width="2.8"/>` +
      `<path d="M0-18c-7.5 0-12.5 5.4-12.5 12.2 0 4.6 2.5 8 5.8 11.2 1.4 1.4 2.2 2.8 2.2 4.6h9c0-1.8.8-3.2 2.2-4.6 3.3-3.2 5.8-6.6 5.8-11.2C12.5-12.6 7.5-18 0-18Z" fill="#FFF4C2" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-5.5 13H5.5M-4.5 16.5H4.5M-3 20H3" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-5-7.5 0-2 5-7.5M0-2V4.5" stroke="${AMBER}" stroke-width="2.3"/>` +
      `<path d="M0-22.5V-25.5M-14.5-16.5l-2.8-2.8M14.5-16.5l2.8-2.8" stroke="${AMBER}" stroke-width="2"/>`,
  ),
  'switch-off': wrapBoard(
    `<path d="M-50 0H-22M16 0H50" stroke-width="2.8"/>` +
      `<path d="M-22 0L14-17" stroke="${INK}" stroke-width="3.2"/>` +
      `<circle cx="-22" cy="0" r="3.6" fill="${TEAL}" stroke="none"/>` +
      `<circle cx="22" cy="0" r="3.6" fill="${TEAL}" stroke="none"/>` +
      `<path d="M0-24V-17" stroke="${AMBER}" stroke-width="2.4"/>`,
  ),
  'switch-on': wrapBoard(
    `<path d="M-50 0H-22M22 0H50" stroke-width="2.8"/>` +
      `<path d="M-22 0H22" stroke="${TEAL}" stroke-width="3.6"/>` +
      `<path d="M-14 0H14" stroke="${INK}" stroke-width="1.6"/>` +
      `<circle cx="-22" cy="0" r="3.6" fill="${INK}" stroke="none"/>` +
      `<circle cx="22" cy="0" r="3.6" fill="${INK}" stroke="none"/>` +
      `<path d="M0-14V-8" stroke="${TEAL}" stroke-width="2.2"/>`,
  ),
  resistor: wrapBoard(
    `<path d="M-50 0H-26L-21-9L-12.5 9L-4-9L4.5 9L13-9L21.5 9L26 0H50" stroke-width="2.7"/>` +
      `<path d="M-16-12.5H16" stroke="${AMBER}" stroke-width="2" stroke-dasharray="3.5 4"/>`,
  ),
  ammeter: wrapBoard(meterBoard()),
  voltmeter: wrapBoard(meterBoard()),
  motor: wrapBoard(
    `<path d="M-50 0H-18M18 0H50" stroke-width="2.8"/>` +
      `<circle cx="0" cy="0" r="18" fill="#E8F7FF" stroke="${INK}" stroke-width="2.6"/>`,
  ),
  bell: wrapBoard(
    `<path d="M-50 0H-18M18 0H50" stroke-width="2.8"/>` +
      `<path d="M-14 8V-3c0-9 6.5-15 14-15s14 6 14 15V8l5 5H-19l5-5Z" fill="#E8F7FF" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-6 18c1.5 5 10.5 5 12 0" stroke="${TEAL}" stroke-width="2.6"/>` +
      `<path d="M-22-9l-4-3M22-9l4-3M0-22v-4" stroke="${AMBER}" stroke-width="2.1"/>`,
  ),
  buzzer: wrapBoard(
    `<path d="M-50 0H-16.5M16.5 0H50" stroke-width="2.8"/>` +
      `<circle cx="0" cy="0" r="16.5" fill="#E8F7FF" stroke="${INK}" stroke-width="2.5"/>` +
      `<circle cx="0" cy="0" r="8.5" fill="#FFF4C2" stroke="${TEAL}" stroke-width="2.2"/>` +
      `<circle cx="0" cy="0" r="2.6" fill="${INK}" stroke="none"/>` +
      `<path d="M-11-19c6-5 16-5 22 0M-7-24c4-3 10-3 14 0" stroke="${AMBER}" stroke-width="2"/>`,
  ),
  diode: wrapBoard(
    `<path d="M-50 0H-12M12 0H50" stroke-width="2.8"/>` +
      `<path d="M-12-13L11 0L-12 13Z" fill="#DDF7F2" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M12-14V14" stroke="${AMBER}" stroke-width="3.2"/>`,
  ),
  inductor: wrapBoard(
    `<path d="M-50 0H-28M28 0H50" stroke-width="2.8"/>` +
      `<path d="M-28 0c0-15 14-15 14 0s14 15 14 0 14-15 14 0 14 15 14 0" stroke="${TEAL}" stroke-width="3.2"/>`,
  ),
  transistor: wrapBoardTall(
    `<circle cx="4" cy="0" r="20" fill="#EEF2FF" stroke="${INK}" stroke-width="2.4"/>` +
      `<path d="M-50 0H-6M-6-13V13" stroke-width="3"/>` +
      `<path d="M-6-5L25-30V-50" stroke-width="2.8"/>` +
      `<path d="M-6 5L25 30V50" stroke-width="2.8"/>` +
      `<path d="M14 27l8 2-2-8" stroke="${TEAL}" stroke-width="2.4"/>`,
  ),
  'relay-off': wrapBoardTall(
    `<rect x="-32" y="-36" width="64" height="72" rx="7" fill="#EEF2FF" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M-50-25H-18M-50 25H-18M50-25H18M50 25H18" stroke-width="2.8"/>` +
      `<path d="M-18-25c-11 0-11 16.5 0 16.5s11 16.5 0 16.5-11 17 0 17" stroke="${TEAL}" stroke-width="2.8"/>` +
      `<path d="M-4 0H12" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="3 3"/>` +
      `<path d="M18 25L6-19" stroke="${AMBER}" stroke-width="3"/>` +
      `<circle cx="18" cy="-25" r="2.8" fill="${INK}" stroke="none"/>` +
      `<circle cx="18" cy="25" r="2.8" fill="${INK}" stroke="none"/>`,
  ),
  'relay-on': wrapBoardTall(
    `<rect x="-32" y="-36" width="64" height="72" rx="7" fill="#EEF2FF" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M-50-25H-18M-50 25H-18M50-25H18M50 25H18" stroke-width="2.8"/>` +
      `<path d="M-18-25c-11 0-11 16.5 0 16.5s11 16.5 0 16.5-11 17 0 17" stroke="${TEAL}" stroke-width="2.8"/>` +
      `<path d="M-4 0H16" stroke="${TEAL}" stroke-width="2" stroke-dasharray="3 3"/>` +
      `<path d="M18 25V-25" stroke="${TEAL}" stroke-width="3.2"/>` +
      `<circle cx="18" cy="-25" r="2.8" fill="${TEAL}" stroke="none"/>` +
      `<circle cx="18" cy="25" r="2.8" fill="${TEAL}" stroke="none"/>`,
  ),
};

/** أيقونات القائمة الجانبية (ملفات SVG نقية بمقاس 128x128) */
export const PALETTE_ICONS: Record<string, string> = {
  wire: wireIconUrl,
  'wire-l': wireLIconUrl,
  battery: batteryIconUrl,
  lamp: lampIconUrl,
  'switch-off': switchOpenIconUrl,
  'switch-on': switchOnIconUrl,
  resistor: resistorIconUrl,
  ammeter: ammeterIconUrl,
  voltmeter: voltmeterIconUrl,
  buzzer: buzzerIconUrl,
  motor: motorIconUrl,
  transistor: transistorIconUrl,
  diode: diodeIconUrl,
  inductor: inductorIconUrl,
  relay: relayIconUrl,
  'relay-off': relayIconUrl,
  'relay-on': relayIconUrl,
  bell: bellIconUrl,
};

export const symbolKey = (t: CompType | 'wire' | 'wire-l', on = false) =>
  t === 'switch' ? (on ? 'switch-on' : 'switch-off') : t === 'relay' ? (on ? 'relay-on' : 'relay-off') : t;

export const symbolUrl = (key: string) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SYMBOLS[key]);

export const paletteIconUrl = (t: CompType | 'wire' | 'wire-l', on = false) =>
  PALETTE_ICONS[symbolKey(t, on)];
