import type { Pt } from '../engine/types';

export const WW = 1100;
export const WH = 660;

export type ViewBox = [number, number, number];

export interface BoundsRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ZoomState {
  pct: number;
  canIn: boolean;
  canOut: boolean;
}

export interface ViewControls {
  zoomCenter(f: number): void;
  fit(): boolean;
  resetView(): void;
  onZoom?: (pct: number, canIn: boolean, canOut: boolean) => void;
}

/** تقييد مربع العرض ضمن حدود العالم وحدود التكبير القصوى والدنيا */
export function clampView(vb: ViewBox, maxZoom = 400): ViewBox {
  const minW = WW / Math.max(100, maxZoom) * 100;
  const w = Math.max(minW, Math.min(WW, vb[2]));
  const h = (w * WH) / WW;
  const x = Math.max(0, Math.min(WW - w, vb[0]));
  const y = Math.max(0, Math.min(WH - h, vb[1]));
  return [x, y, w];
}

/** حساب مربع العرض بعد التكبير/التصغير حول نقطة عالمية ثابتة */
export function zoomedView(vb: ViewBox, factor: number, center: Pt, maxZoom = 400): ViewBox {
  const minW = (WW * 100) / Math.max(100, maxZoom);
  const w = Math.max(minW, Math.min(WW, vb[2] / factor));
  const k = w / vb[2];
  return clampView([center[0] - (center[0] - vb[0]) * k, center[1] - (center[1] - vb[1]) * k, w], maxZoom);
}

/** حساب نسبة التكبير المئوية وحالة إمكانية التكبير/التصغير */
export function zoomInfo(vb: ViewBox, maxZoom = 400): ZoomState {
  const minW = (WW * 100) / Math.max(100, maxZoom);
  return {
    pct: Math.round((WW / vb[2]) * 100),
    canIn: vb[2] > minW + 0.5,
    canOut: vb[2] < WW - 0.5,
  };
}

/** حساب مربع العرض الملائم لمستطيل الدارة مع مراعاة نسبة أبعاد اللوحة الفعلية */
export function fitView(
  bounds: BoundsRect,
  padding = 0,
  maxZoom = 400,
  screenAspect = WW / WH,
): ViewBox {
  const x1 = Math.max(0, bounds.x1 - padding);
  const y1 = Math.max(0, bounds.y1 - padding);
  const x2 = Math.min(WW, bounds.x2 + padding);
  const y2 = Math.min(WH, bounds.y2 + padding);
  const bw = Math.max(1, x2 - x1);
  const bh = Math.max(1, y2 - y1);
  const minW = (WW * 100) / Math.max(100, maxZoom);
  const safeAspect = Number.isFinite(screenAspect) && screenAspect > 0 ? Math.max(0.25, screenAspect) : WW / WH;
  const effAspect = Math.min(WW / WH, safeAspect);
  const w = Math.max(bw, bh * effAspect, minW);
  const h = (w * WH) / WW;
  return clampView([(x1 + x2) / 2 - w / 2, (y1 + y2) / 2 - h / 2, w], maxZoom);
}
