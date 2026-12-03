import { RESIDENTIAL_GUIDE_ENTRIES } from './guideContentResidential';
import { LAB_GUIDE_ENTRIES } from './guideContentLab';
import type { ElectricalGuideEntry, GuideDomain } from './types';

const RES_ORDER = [
  'supply',
  'main_breaker',
  'rcd',
  'mcb',
  'n_bar',
  'pe_bar',
  'junction_box',
  'conduit',
  'switch_1way',
  'switch_2way',
  'switch_intermediate',
  'push_button',
  'teleruptor',
  'timer_stair',
  'lamp',
  'socket',
  'water_heater',
  'washer',
  'ac_unit',
  'oven',
  'wire:L',
  'wire:N',
  'wire:PE',
  'wire:SW',
] as const;

const LAB_ORDER = [
  'battery',
  'switch',
  'lamp',
  'resistor',
  'ammeter',
  'voltmeter',
  'buzzer',
  'motor',
  'transistor',
  'diode',
  'inductor',
  'relay',
  'bell',
  'wire',
] as const;

export function normalizeGuideComponentId(domain: GuideDomain, rawId: string): string {
  if (domain === 'lab') {
    if (rawId === 'wire-l' || rawId === 'wire') return 'wire';
    return rawId;
  }
  if (rawId === 'L' || rawId === 'N' || rawId === 'PE' || rawId === 'SW') {
    return `wire:${rawId}`;
  }
  return rawId;
}

export function getGuideEntry(domain: GuideDomain, componentId: string): ElectricalGuideEntry | undefined {
  const id = normalizeGuideComponentId(domain, componentId);
  if (domain === 'residential') {
    return RESIDENTIAL_GUIDE_ENTRIES[id];
  }
  return LAB_GUIDE_ENTRIES[id];
}

export function getGuideEntriesByDomain(domain: GuideDomain): ElectricalGuideEntry[] {
  if (domain === 'residential') {
    return RES_ORDER.map((k) => RESIDENTIAL_GUIDE_ENTRIES[k]).filter(Boolean);
  }
  return LAB_ORDER.map((k) => LAB_GUIDE_ENTRIES[k]).filter(Boolean);
}

export function getAllGuideEntries(): ElectricalGuideEntry[] {
  return [...getGuideEntriesByDomain('residential'), ...getGuideEntriesByDomain('lab')];
}

export function getGuideCounts(): { residential: number; lab: number; total: number } {
  const res = getGuideEntriesByDomain('residential').length;
  const lab = getGuideEntriesByDomain('lab').length;
  return { residential: res, lab, total: res + lab };
}
