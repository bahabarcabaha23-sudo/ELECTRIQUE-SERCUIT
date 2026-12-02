import { Container } from 'pixi.js';
import type { Application } from 'pixi.js';
import type { Comp, Pt, Wire } from '../engine/types';
import { bbox, mapOf } from '../engine/geometry';
import { clampView, fitView, WH, WW, zoomedView, zoomInfo } from './viewMath';
import type { ViewBox } from './viewMath';

export { WH, WW };

/** منطق العرض والتكبير والتحريك المشترك بين المخطط والعرض الواقعي */
export class Viewport {
  vb: ViewBox = [0, 0, WW];
  onZoom?: (pct: number, canIn: boolean, canOut: boolean) => void;

  constructor(
    private app: Application,
    private world: Container,
    public readonly maxZoom = 400,
  ) {}

  get scale(): number {
    return this.world.scale.x || 1;
  }

  applyView() {
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    if (!W || !H || !Number.isFinite(W) || !Number.isFinite(H)) return;
    const [x, y, w] = this.vb;
    const h = (w * WH) / WW;
    const s = Math.min(W / w, H / h);
    if (!Number.isFinite(s) || s <= 0) return;
    this.world.scale.set(s);
    this.world.position.set(-x * s + (W - w * s) / 2, -y * s + (H - h * s) / 2);
    const info = zoomInfo(this.vb, this.maxZoom);
    this.onZoom?.(info.pct, info.canIn, info.canOut);
  }

  setVB(x: number, y: number, w: number) {
    this.vb = clampView([x, y, w], this.maxZoom);
    this.applyView();
  }

  zoomAt(f: number, c: Pt) {
    this.vb = zoomedView(this.vb, f, c, this.maxZoom);
    this.applyView();
  }

  zoomCenter(f: number) {
    this.zoomAt(f, [this.vb[0] + this.vb[2] / 2, this.vb[1] + ((this.vb[2] * WH) / WW) / 2]);
  }

  resetView() {
    this.setVB(0, 0, WW);
  }

  fit(comps: Comp[], wires: Wire[], padding = 0): boolean {
    return this.fitBox(bbox(comps, wires, mapOf(comps)), padding);
  }

  fitBox(b: { x1: number; y1: number; x2: number; y2: number } | null, padding = 0): boolean {
    if (!b) return false;
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const aspect = W > 0 && H > 0 ? W / H : WW / WH;
    this.vb = fitView(b, padding, this.maxZoom, aspect);
    this.applyView();
    return true;
  }

  toWorld(g: { x: number; y: number }): Pt {
    const l = this.world.toLocal(g);
    return [l.x, l.y];
  }

  clientToWorld(cx: number, cy: number): Pt {
    const r = this.app.canvas.getBoundingClientRect();
    return this.toWorld({ x: cx - r.left, y: cy - r.top });
  }
}

/** وحدة تحكم بقرص الإصبعين (Pinch-to-zoom) للأجهزة اللمسية */
export class PinchController {
  private pts = new Map<number, Pt>();
  private lastDist = 0;
  private lastMid: Pt = [0, 0];
  private active = false;

  constructor(
    private el: HTMLElement,
    private vp: Viewport,
    private onStart?: () => void,
    private onZoom?: () => void,
  ) {
    el.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  get isPinching(): boolean {
    return this.active || this.pts.size >= 2;
  }

  destroy() {
    this.el.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.pts.clear();
  }

  private pairMetrics(): { dist: number; mid: Pt } | null {
    if (this.pts.size < 2) return null;
    const it = this.pts.values();
    const a = it.next().value as Pt;
    const b = it.next().value as Pt;
    return {
      dist: Math.hypot(b[0] - a[0], b[1] - a[1]),
      mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    };
  }

  private onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pts.size === 2) {
      this.active = true;
      const m = this.pairMetrics();
      if (m) {
        this.lastDist = m.dist;
        this.lastMid = m.mid;
      }
      this.onStart?.();
    }
  };

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !this.pts.has(e.pointerId)) return;
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (!this.active || this.pts.size < 2) return;
    const m = this.pairMetrics();
    if (!m || this.lastDist < 8 || m.dist < 8) return;
    const factor = m.dist / this.lastDist;
    const worldMid = this.vp.clientToWorld(m.mid[0], m.mid[1]);
    this.vp.zoomAt(factor, worldMid);
    const s = this.vp.scale;
    const dx = m.mid[0] - this.lastMid[0];
    const dy = m.mid[1] - this.lastMid[1];
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
      this.vp.setVB(this.vp.vb[0] - dx / s, this.vp.vb[1] - dy / s, this.vp.vb[2]);
    }
    this.lastDist = m.dist;
    this.lastMid = m.mid;
    this.onZoom?.();
  };

  private onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    this.pts.delete(e.pointerId);
    if (this.pts.size === 0) {
      this.active = false;
      this.lastDist = 0;
    }
  };
}
