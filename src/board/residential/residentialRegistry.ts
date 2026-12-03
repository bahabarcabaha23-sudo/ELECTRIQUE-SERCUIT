import { CONDUCTOR_META, RES_CATALOG } from '../../engine/residential/catalog';
import type { ConductorRole, ResCategory, ResCompType } from '../../engine/residential/types';
import { getResCompEnglishName, getResWireEnglishName } from './residentialAssets';
import { resPaletteIconUrl, resWireToolIconUrl } from './residentialSymbols';

export type ResPaletteItemId = ResCompType | `wire:${ConductorRole}`;

export interface ResRegistryItem {
  id: ResPaletteItemId;
  label: string;
  nameEn: string;
  category: ResCategory;
  iconUrl: string;
  wireRole?: ConductorRole;
  compType?: ResCompType;
}

export interface ResPaletteGroup {
  id: ResCategory;
  label: string;
  items: ResRegistryItem[];
}

const wireItem = (role: ConductorRole): ResRegistryItem => ({
  id: `wire:${role}`,
  label: CONDUCTOR_META[role].label,
  nameEn: getResWireEnglishName(role),
  category: 'conductors',
  iconUrl: resWireToolIconUrl(role),
  wireRole: role,
});

const compItem = (t: ResCompType): ResRegistryItem => ({
  id: t,
  label: RES_CATALOG[t].name,
  nameEn: getResCompEnglishName(t),
  category: RES_CATALOG[t].category,
  iconUrl: resPaletteIconUrl(t),
  compType: t,
});

export const RES_PALETTE_GROUPS: readonly ResPaletteGroup[] = [
  {
    id: 'conductors',
    label: 'الموصلات والمسارات والعلب',
    items: [
      wireItem('L'),
      wireItem('N'),
      wireItem('PE'),
      wireItem('SW'),
      compItem('junction_box'),
      compItem('conduit'),
    ],
  },
  {
    id: 'protection',
    label: 'التغذية والحماية ولوحة التوزيع',
    items: [
      compItem('supply'),
      compItem('main_breaker'),
      compItem('rcd'),
      compItem('mcb'),
      compItem('n_bar'),
      compItem('pe_bar'),
    ],
  },
  {
    id: 'control',
    label: 'مفاتيح وأجهزة التحكم السكنية',
    items: [
      compItem('switch_1way'),
      compItem('switch_2way'),
      compItem('switch_intermediate'),
      compItem('push_button'),
      compItem('teleruptor'),
      compItem('timer_stair'),
    ],
  },
  {
    id: 'loads',
    label: 'الأحمال والمآخذ والأجهزة المنزلية',
    items: [
      compItem('lamp'),
      compItem('socket'),
      compItem('water_heater'),
      compItem('washer'),
      compItem('ac_unit'),
      compItem('oven'),
    ],
  },
];
