import type { ConductorRole, ResCompType } from '../../engine/residential/types';

import supplyImg from '../../assets/residential/protection/supply.png';
import mainBreakerImg from '../../assets/residential/protection/main_breaker.png';
import rcdImg from '../../assets/residential/protection/rcd.png';
import mcbImg from '../../assets/residential/protection/mcb.png';
import nBarImg from '../../assets/residential/distribution/n_bar.png';
import peBarImg from '../../assets/residential/distribution/pe_bar.png';
import junctionBoxImg from '../../assets/residential/junction-boxes/junction_box.png';
import conduitImg from '../../assets/residential/conduits/conduit.png';
import switch1WayImg from '../../assets/residential/switches/switch_1way.png';
import switch2WayImg from '../../assets/residential/switches/switch_2way.png';
import switchIntermediateImg from '../../assets/residential/switches/switch_intermediate.png';
import pushButtonImg from '../../assets/residential/switches/push_button.png';
import teleruptorImg from '../../assets/residential/switches/teleruptor.png';
import timerStairImg from '../../assets/residential/switches/timer_stair.png';
import lampImg from '../../assets/residential/lighting/lamp.png';
import socketImg from '../../assets/residential/sockets/socket.png';
import waterHeaterImg from '../../assets/residential/appliances/water_heater.png';
import washerImg from '../../assets/residential/appliances/washer.png';
import acUnitImg from '../../assets/residential/appliances/ac_unit.png';
import ovenImg from '../../assets/residential/appliances/oven.png';
import wireLImg from '../../assets/residential/cables/wire_L.png';
import wireNImg from '../../assets/residential/cables/wire_N.png';
import wirePEImg from '../../assets/residential/cables/wire_PE.png';
import wireSWImg from '../../assets/residential/cables/wire_SW.png';

export interface ResAssetMeta {
  imageUrl: string;
  nameEn: string;
}

export const RES_COMP_ASSETS: Record<ResCompType, ResAssetMeta> = {
  supply: { imageUrl: supplyImg, nameEn: 'Energy Meter & Supply' },
  main_breaker: { imageUrl: mainBreakerImg, nameEn: 'Main Circuit Breaker' },
  rcd: { imageUrl: rcdImg, nameEn: 'RCD / DDR 30mA' },
  mcb: { imageUrl: mcbImg, nameEn: 'Miniature Circuit Breaker' },
  n_bar: { imageUrl: nBarImg, nameEn: 'Neutral Busbar' },
  pe_bar: { imageUrl: peBarImg, nameEn: 'Earth Busbar' },
  junction_box: { imageUrl: junctionBoxImg, nameEn: 'Junction Box' },
  conduit: { imageUrl: conduitImg, nameEn: 'Electrical Conduit' },
  switch_1way: { imageUrl: switch1WayImg, nameEn: 'Single Light Switch' },
  switch_2way: { imageUrl: switch2WayImg, nameEn: 'Two-Way Switch' },
  switch_intermediate: { imageUrl: switchIntermediateImg, nameEn: 'Intermediate Switch' },
  push_button: { imageUrl: pushButtonImg, nameEn: 'Push Button Switch' },
  teleruptor: { imageUrl: teleruptorImg, nameEn: 'Impulse Relay / Contactor' },
  timer_stair: { imageUrl: timerStairImg, nameEn: 'Staircase Timer Switch' },
  lamp: { imageUrl: lampImg, nameEn: 'LED Lamp' },
  socket: { imageUrl: socketImg, nameEn: 'Wall Power Socket' },
  water_heater: { imageUrl: waterHeaterImg, nameEn: 'Water Heater' },
  washer: { imageUrl: washerImg, nameEn: 'Washing Machine' },
  ac_unit: { imageUrl: acUnitImg, nameEn: 'Split Air Conditioner' },
  oven: { imageUrl: ovenImg, nameEn: 'Electric Oven' },
};

export const RES_WIRE_ASSETS: Record<ConductorRole, ResAssetMeta> = {
  L: { imageUrl: wireLImg, nameEn: 'Live / Phase Wire (L)' },
  N: { imageUrl: wireNImg, nameEn: 'Neutral Wire (N)' },
  PE: { imageUrl: wirePEImg, nameEn: 'Earth Wire (PE)' },
  SW: { imageUrl: wireSWImg, nameEn: 'Switched Return (SW)' },
};

export function getResCompImageUrl(t: ResCompType): string {
  return RES_COMP_ASSETS[t].imageUrl;
}

export function getResWireImageUrl(role: ConductorRole): string {
  return RES_WIRE_ASSETS[role].imageUrl;
}

export function getResCompEnglishName(t: ResCompType): string {
  return RES_COMP_ASSETS[t].nameEn;
}

export function getResWireEnglishName(role: ConductorRole): string {
  return RES_WIRE_ASSETS[role].nameEn;
}
