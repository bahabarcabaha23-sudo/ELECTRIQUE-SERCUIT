import { NAMES } from '../engine/types';
import type { CompType } from '../engine/types';
import { paletteIconUrl, symbolKey } from './symbols';

export type PaletteItemId = CompType | 'wire' | 'wire-l';

export interface RegistryEntry {
  id: PaletteItemId;
  label: string;
  group: 'wires' | 'sources' | 'loads' | 'control' | 'meters';
  iconUrl: string;
  boardKey: (on?: boolean) => string;
}

export interface PaletteGroup {
  id: RegistryEntry['group'];
  label: string;
  items: RegistryEntry[];
}

const entry = (id: PaletteItemId, group: RegistryEntry['group']): RegistryEntry => ({
  id,
  label: NAMES[id],
  group,
  iconUrl: paletteIconUrl(id),
  boardKey: (on = false) => symbolKey(id, on),
});

/** سجل العناصر والأيقونات المعتمد في الواجهة ومساحة العمل (بدون أي منطق محاكاة) */
export const COMPONENT_REGISTRY: Record<PaletteItemId, RegistryEntry> = {
  wire: entry('wire', 'wires'),
  'wire-l': entry('wire-l', 'wires'),
  battery: entry('battery', 'sources'),
  switch: entry('switch', 'sources'),
  lamp: entry('lamp', 'loads'),
  motor: entry('motor', 'loads'),
  bell: entry('bell', 'loads'),
  buzzer: entry('buzzer', 'loads'),
  resistor: entry('resistor', 'loads'),
  inductor: entry('inductor', 'loads'),
  diode: entry('diode', 'control'),
  transistor: entry('transistor', 'control'),
  relay: entry('relay', 'control'),
  ammeter: entry('ammeter', 'meters'),
  voltmeter: entry('voltmeter', 'meters'),
};

export const PALETTE_GROUPS: PaletteGroup[] = [
  { id: 'wires', label: 'التوصيل والأسلاك', items: [COMPONENT_REGISTRY.wire, COMPONENT_REGISTRY['wire-l']] },
  { id: 'sources', label: 'المصادر والقواطع', items: [COMPONENT_REGISTRY.battery, COMPONENT_REGISTRY.switch] },
  {
    id: 'loads',
    label: 'الأحمال والمقاومات والملفات',
    items: [
      COMPONENT_REGISTRY.lamp,
      COMPONENT_REGISTRY.motor,
      COMPONENT_REGISTRY.bell,
      COMPONENT_REGISTRY.buzzer,
      COMPONENT_REGISTRY.resistor,
      COMPONENT_REGISTRY.inductor,
    ],
  },
  {
    id: 'control',
    label: 'أشباه الموصلات والتحكم',
    items: [COMPONENT_REGISTRY.diode, COMPONENT_REGISTRY.transistor, COMPONENT_REGISTRY.relay],
  },
  { id: 'meters', label: 'أجهزة القياس', items: [COMPONENT_REGISTRY.ammeter, COMPONENT_REGISTRY.voltmeter] },
];
