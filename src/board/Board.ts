import { Application, Circle, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent } from 'pixi.js';
import type { CircuitStore } from '../store';
import type { Comp, End, Pt, Wire } from '../engine/types';
import {
  bbox,
  keyOf,
  mapOf,
  polyDist,
  resolveWireSnap,
  snapTarget,
  snapX,
  snapY,
  termIndices,
  termPos,
  wirePts,
} from '../engine/geometry';
import type { SnapHit } from '../engine/geometry';
import { NAMES } from '../engine/types';
import type { ContextMenuRequest } from '../education/types';
import { wireFlows } from '../engine/flow';
import { readingOf } from '../engine/format';
import { SYMBOLS, symbolKey, symbolUrl } from './symbols';
import { Viewport, PinchController, WH, WW } from './viewport';
import type { ViewControls } from './viewMath';

type Drag = { k: 'wend' | 'wire' | 'move' | 'multi' | 'pan'; [key: string]: any };
interface PendingWire {
  startEnd: End;
  startPos: Pt;
  targetEnd: End;
  targetPos: Pt;
  targetKind: SnapHit['kind'];
  downScreen: Pt;
  movedFar: boolean;
}

/** محرك الرسم والتفاعل (PixiJS): الرسم، السحب، الالتصاق، التكبير والتحريك */
export class Board implements ViewControls {
  readonly app = new Application();
  onZoom?: (pct: number, canIn: boolean, canOut: boolean) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
  private world = new Container();
  private gridG = new Graphics();
  private wireG = new Graphics();
  private wireHitL = new Container();
  private flowG = new Graphics();
  private compL = new Container();
  private overG = new Graphics();
  private handleL = new Container();
  private labelL = new Container();
  private tex: Record<string, Texture> = {};
  private vp = new Viewport(this.app, this.world, 400);
  private pinch?: PinchController;
  private host?: HTMLElement;
  private ro?: ResizeObserver;
  private destroyed = false;
  private paused = false;
  private D: Drag | null = null;
  private pendingWire: PendingWire | null = null;
  private hoverSnap: SnapHit | null = null;
  private flows: { pts: Pt[]; f: number }[] = [];
  private t = 0;
  private unsub?: () => void;
  private onContext = (e: MouseEvent) => {
    e.preventDefault();
    if (this.cancelPendingWire(true)) return;
    if (!this.onContextMenuReq) return;
    const p = this.clientToWorld(e.clientX, e.clientY);
    const { comps, wires } = this.store;
    for (let i = comps.length - 1; i >= 0; i--) {
      const c = comps[i];
      const tall = c.t === 'transistor' || c.t === 'relay';
      const vert = c.r % 180 !== 0;
      const hw = tall ? 54 : vert ? 28 : 52;
      const hh = tall ? 54 : vert ? 52 : 28;
      if (Math.abs(p[0] - c.x) <= hw && Math.abs(p[1] - c.y) <= hh) {
        this.store.select(c.id, null);
        this.onContextMenuReq({
          kind: 'comp',
          domain: 'lab',
          componentId: c.t,
          label: NAMES[c.t],
          compId: c.id,
          hasToggle: c.t === 'switch',
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }
    }
    const m = mapOf(comps);
    for (let i = wires.length - 1; i >= 0; i--) {
      const w = wires[i];
      if (polyDist(p, wirePts(m, w)) <= 10) {
        this.store.select(null, i);
        this.onContextMenuReq({
          kind: 'wire',
          domain: 'lab',
          componentId: 'wire',
          label: 'سلك توصيل',
          wireIndex: i,
          isWireCorner: Boolean(w.corner),
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }
    }
  };
  private onWinUp = () => {
    if (this.D) {
      this.D = null;
      this.store.emit();
      this.updateIdleCursor();
    }
  };

  constructor(private store: CircuitStore) {}

  private preventWheel = (e: WheelEvent) => e.preventDefault();

  async init(host: HTMLElement) {
    this.host = host;
    await this.app.init({
      resizeTo: host,
      background: 0xf1f5f9,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }
    await Promise.all(
      Object.keys(SYMBOLS).map(async (k) => {
        const img = new Image();
        img.src = symbolUrl(k);
        await img.decode();
        this.tex[k] = Texture.from(img);
      }),
    );
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }
    host.appendChild(this.app.canvas);
    this.gridG.rect(0, 0, WW, WH).fill(0xf8fafc).stroke({ width: 1, color: 0xe2e8f0 });
    for (let x = 25; x < WW; x += 25) {
      for (let y = 25; y < WH; y += 25) this.gridG.circle(x, y, 0.95);
    }
    this.gridG.fill(0xcbd5e1);

    this.gridG.eventMode = 'none';
    this.wireG.eventMode = 'none';
    this.flowG.eventMode = 'none';
    this.overG.eventMode = 'none';
    this.labelL.eventMode = 'none';
    this.labelL.interactiveChildren = false;

    this.world.addChild(
      this.gridG,
      this.wireG,
      this.wireHitL,
      this.flowG,
      this.compL,
      this.overG,
      this.handleL,
      this.labelL,
    );
    const st = this.app.stage;
    st.addChild(this.world);
    st.eventMode = 'static';
    st.hitArea = this.app.screen;
    st.on('pointerdown', this.onStageDown);
    st.on('globalpointermove', this.onMove);
    st.on('pointerup', this.onUp);
    st.on('pointerupoutside', this.onUp);
    st.on('wheel', this.onWheel);

    this.app.canvas.addEventListener('wheel', this.preventWheel, { passive: false });
    this.app.canvas.addEventListener('contextmenu', this.onContext);
    window.addEventListener('pointerup', this.onWinUp);

    this.pinch = new PinchController(
      this.app.canvas,
      this.vp,
      () => {
        if (this.D) {
          this.D = null;
          this.store.emit();
        }
        this.pendingWire = null;
        this.updateIdleCursor();
      },
      () => this.updateIdleCursor(),
    );

    this.vp.onZoom = (pct, canIn, canOut) => this.onZoom?.(pct, canIn, canOut);
    this.ro = new ResizeObserver(() => {
      if (this.destroyed || !host.clientWidth || !host.clientHeight) return;
      this.app.resize();
      this.vp.applyView();
    });
    this.ro.observe(host);
    this.app.renderer.on('resize', () => this.vp.applyView());
    this.app.ticker.add((tk) => {
      if (this.destroyed || this.paused) return;
      this.t += tk.deltaTime;
      this.drawFlow();
    });
    this.unsub = this.store.subscribe(() => {
      if (this.destroyed) return;
      if (this.store.tool !== 'wire') {
        this.pendingWire = null;
        this.hoverSnap = null;
      }
      this.redraw();
      this.updateIdleCursor();
    });
    this.vp.applyView();
    this.redraw();
    if (this.paused) this.app.ticker.stop();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (this.destroyed) return;
    if (paused) {
      this.app.ticker.stop();
      return;
    }
    this.app.ticker.start();
    if (this.host && this.host.clientWidth > 0 && this.host.clientHeight > 0) {
      this.app.resize();
      this.vp.applyView();
    }
  }

  destroy() {
    this.destroyed = true;
    this.ro?.disconnect();
    this.pinch?.destroy();
    this.unsub?.();
    this.app.canvas?.removeEventListener('wheel', this.preventWheel);
    this.app.canvas?.removeEventListener('contextmenu', this.onContext);
    window.removeEventListener('pointerup', this.onWinUp);
    this.app.ticker.stop();
    try {
      this.app.destroy(true, { children: true });
    } catch {
      // تجاهل أخطاء التدمير المزدوج
    }
  }

  /** إلغاء السلك قيد الرسم أو الخروج من وضع السلك عند عدم وجود سلك قيد الرسم */
  cancelPendingWire(exitToolIfIdle = false): boolean {
    if (this.pendingWire) {
      this.pendingWire = null;
      this.redraw();
      this.updateIdleCursor();
      return true;
    }
    if (this.D?.k === 'wire') {
      this.D = null;
      this.redraw();
      this.updateIdleCursor();
      return true;
    }
    if (exitToolIfIdle && this.store.tool === 'wire') {
      this.store.setTool('select');
      return true;
    }
    return false;
  }

  // ---------- العرض والتكبير ----------
  zoomAt(f: number, c: Pt) { this.vp.zoomAt(f, c); }
  zoomCenter(f: number) { this.vp.zoomCenter(f); }
  resetView() { this.vp.resetView(); }
  fit(): boolean { return this.vp.fit(this.store.comps, this.store.wires); }
  private toWorld(g: { x: number; y: number }): Pt { return this.vp.toWorld(g); }
  clientToWorld(cx: number, cy: number): Pt { return this.vp.clientToWorld(cx, cy); }

  // ---------- الرسم ----------
  private path(g: Graphics, pts: Pt[]) {
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  }

  private dashLine(g: Graphics, x1: number, y1: number, x2: number, y2: number, color = 0x4f46e5, width = 2.5, alpha = 0.85) {
    const L = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 0; d < L; d += 10) {
      const e = Math.min(d + 6, L);
      g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(x1 + ((x2 - x1) * e) / L, y1 + ((y2 - y1) * e) / L);
    }
    g.stroke({ width, color, alpha, cap: 'round' });
  }

  private dashRect(g: Graphics, x: number, y: number, w: number, h: number, color = 0x4f46e5, width = 1.5) {
    const seg = (x1: number, y1: number, x2: number, y2: number) => {
      const L = Math.hypot(x2 - x1, y2 - y1);
      for (let d = 0; d < L; d += 9) {
        const e = Math.min(d + 5, L);
        g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(x1 + ((x2 - x1) * e) / L, y1 + ((y2 - y1) * e) / L);
      }
    };
    seg(x, y, x + w, y);
    seg(x + w, y, x + w, y + h);
    seg(x + w, y + h, x, y + h);
    seg(x, y + h, x, y);
    g.stroke({ width, color });
  }

  private label(text: string, x: number, y: number, size = 11.5, fill = 0x0f172a, ax = 0.5) {
    const t = new Text({
      text,
      style: { fontFamily: 'Tajawal, Tahoma, sans-serif', fontSize: size, fontWeight: '700', fill, stroke: { color: 0xf8fafc, width: 3 } },
    });
    t.anchor.set(ax, 0.5);
    t.position.set(x, y);
    this.labelL.addChild(t);
  }

  private makeWireHit(pts: Pt[], index: number) {
    const hitG = new Graphics();
    const pad = 8;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const nx = (-dy / len) * pad, ny = (dx / len) * pad;
      hitG.poly([x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny]);
    }
    hitG.fill({ color: 0x000000, alpha: 0.001 });
    hitG.eventMode = 'static';
    hitG.cursor = this.store.tool === 'wire' ? 'crosshair' : 'grab';
    hitG.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.pinch?.isPinching) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      const p = this.toWorld(e.global);
      if (this.store.tool === 'wire') {
        this.handleWireToolDown(p, e.global);
        return;
      }
      if (this.store.sel.all) {
        this.D = this.multi(p, this.store.comps, this.store.wires);
        this.setCursor('grabbing');
        return;
      }
      this.D = this.multi(p, [], [this.store.wires[index]]);
      if (this.D) this.setCursor('grabbing');
      this.store.select(null, index);
    });
    this.wireHitL.addChild(hitG);
  }

  redraw() {
    const { comps, wires, sel, sim, tool } = this.store, m = mapOf(comps), g = this.wireG, ov = this.overG;
    g.clear();
    ov.clear();
    this.wireHitL.removeChildren().forEach((c) => c.destroy());
    this.compL.removeChildren().forEach((c) => c.destroy());
    this.handleL.removeChildren().forEach((c) => c.destroy());
    this.labelL.removeChildren().forEach((c) => c.destroy());

    // رسم الأسلاك ومناطق التفاعل الخاصة بها
    wires.forEach((w, i) => {
      const pts = wirePts(m, w);
      const on = sel.wire === i || sel.all;
      this.path(g, pts);
      g.stroke({ width: on ? 3.8 : 2.8, color: on ? 0x4f46e5 : 0x18324b, cap: 'round', join: 'round' });
      this.makeWireHit(pts, i);
    });

    const fl = wireFlows(comps, wires, sim);
    this.flows = wires.map((w, i) => ({ pts: wirePts(m, w), f: fl[i] }));

    // رسم العناصر مع تفعيل التفاعل المباشر على كل عنصر (eventMode = 'static')
    comps.forEach((c) => {
      const res = sim.results[c.id], vert = c.r % 180 !== 0;
      const tall = c.t === 'transistor' || c.t === 'relay';
      const box = new Container();
      box.position.set(c.x, c.y);
      box.eventMode = 'static';
      box.cursor = tool === 'wire' ? 'crosshair' : c.t === 'switch' ? 'pointer' : 'grab';
      box.hitArea = tall
        ? new Rectangle(-54, -54, 108, 108)
        : new Rectangle(vert ? -28 : -52, vert ? -52 : -28, vert ? 56 : 104, vert ? 104 : 56);

      const o = c.t === 'lamp' ? res?.o ?? 0 : 0;
      if (o > 0) {
        const gl = new Graphics();
        gl.circle(0, 0, 26 + o * 10).fill({ color: 0xfde047, alpha: Math.min(1, o * 1.1) * 0.45 });
        gl.circle(0, 0, 14).fill({ color: 0xfde047, alpha: o });
        box.addChild(gl);
      } else if (res?.active && (c.t === 'motor' || c.t === 'bell' || c.t === 'buzzer' || c.t === 'diode' || c.t === 'transistor' || c.t === 'relay')) {
        const gl = new Graphics();
        const glowCol = c.t === 'bell' || c.t === 'buzzer' ? 0xf59e0b : 0x14b8a6;
        gl.circle(0, 0, 24).fill({ color: glowCol, alpha: 0.18 });
        box.addChild(gl);
      }

      const sp = new Sprite(this.tex[symbolKey(c.t, c.t === 'relay' ? !!res?.active : !!c.on)]);
      sp.anchor.set(0.5);
      sp.scale.set(0.5);
      sp.rotation = (c.r * Math.PI) / 180;
      box.addChild(sp);

      box.on('pointerdown', (e: FederatedPointerEvent) => {
        if (this.pinch?.isPinching) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.stopPropagation();
        const p = this.toWorld(e.global);
        if (this.store.tool === 'wire') {
          this.handleWireToolDown(p, e.global);
          return;
        }
        if (this.store.sel.all) {
          this.D = this.multi(p, this.store.comps, this.store.wires);
          this.setCursor('grabbing');
          return;
        }
        this.D = { k: 'move', id: c.id, dx: p[0] - c.x, dy: p[1] - c.y, sx: c.x, sy: c.y, mv: false };
        this.setCursor(c.t === 'switch' ? 'pointer' : 'grabbing');
        this.store.select(c.id, null);
      });

      this.compL.addChild(box);

      const bx = tall ? 56 : vert ? 30 : 54;
      const by = tall ? 56 : vert ? 54 : 30;
      if (sel.all || sel.comp === c.id) {
        this.dashRect(ov, c.x - bx, c.y - by, bx * 2, by * 2);
      }
      if (this.store.hintIds.includes(c.id)) {
        this.dashRect(ov, c.x - (bx + 6), c.y - (by + 6), (bx + 6) * 2, (by + 6) * 2, 0xdc2626, 2.2);
      }

      // نقاط التوصيل (أقطاب العنصر) التفاعلية لجميع الأقطاب (2 أو 3 أو 4)
      termIndices(c.t).forEach((j) => {
        const key = `${c.id}.${j}`;
        const q = termPos(m, key);
        const col =
          c.t === 'battery'
            ? (j ? 0xe11d48 : 0x2563eb)
            : c.t === 'transistor'
              ? (j === 0 ? 0x0d9488 : j === 1 ? 0xe11d48 : 0x2563eb)
              : c.t === 'relay'
                ? (j < 2 ? 0x0d9488 : 0xd97706)
                : 0x4f46e5;
        ov.circle(q[0], q[1], 4.5).fill(col).stroke({ width: 1.8, color: 0xffffff });

        const th = new Graphics();
        th.position.set(q[0], q[1]);
        th.circle(0, 0, 13).fill({ color: 0x000000, alpha: 0.001 });
        th.eventMode = 'static';
        th.cursor = 'crosshair';
        th.hitArea = new Circle(0, 0, 13);
        th.on('pointerdown', (e: FederatedPointerEvent) => {
          if (this.pinch?.isPinching) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          e.stopPropagation();
          const p = this.toWorld(e.global);
          if (this.store.tool === 'wire') {
            this.handleWireToolDown(p, e.global);
            return;
          }
          this.D = { k: 'wire', f: key, p: q };
          this.setCursor('crosshair');
          this.store.select(null, null);
        });
        this.handleL.addChild(th);
      });

      if (!sel.all && sel.comp === c.id && tool !== 'wire') this.rotBtn(ov, c);
      if (c.t === 'ammeter' || c.t === 'voltmeter' || c.t === 'motor') {
        const mt = new Text({
          text: c.t === 'ammeter' ? 'A' : c.t === 'voltmeter' ? 'V' : 'M',
          style: { fontFamily: 'Arial, Tahoma, sans-serif', fontSize: 13.5, fontWeight: '800', fill: 0x14b8a6 },
        });
        mt.anchor.set(0.5);
        mt.position.set(c.x, c.y + 0.5);
        this.labelL.addChild(mt);
      }
      if (c.t === 'transistor') {
        const pinNames = ['B', 'C', 'E'];
        const pinCols = [0x0d9488, 0xe11d48, 0x2563eb];
        termIndices(c.t).forEach((j) => {
          const qp = termPos(m, `${c.id}.${j}`);
          const dx = qp[0] - c.x, dy = qp[1] - c.y;
          const len = Math.hypot(dx, dy) || 1;
          const lx = c.x + dx * 0.62 - (dy / len) * 10;
          const ly = c.y + dy * 0.62 + (dx / len) * 10;
          this.label(pinNames[j], lx, ly, 10, pinCols[j]);
        });
      }
      if (c.t === 'battery') {
        const q1 = termPos(m, `${c.id}.1`);
        const ux = (q1[0] - c.x) / 50, uy = (q1[1] - c.y) / 50;
        this.label('+', c.x + ux * 38 - uy * 13, c.y + uy * 38 + ux * 13, 12.5, 0xd97706);
        this.label('−', c.x - ux * 38 - uy * 13, c.y - uy * 38 + ux * 13, 12.5, 0x0d9488);
      }
      const rd = this.reading(c);
      if (rd) {
        if (tall) this.label(rd, c.x, c.y - 70, 11.2, 0x0f172a);
        else if (vert) this.label(rd, c.x + 31, c.y + 2, 11.5, 0x0f172a, 0);
        else this.label(rd, c.x, c.y - 35);
      }
    });

    // نهايات الأسلاك الحرة / العقد التفاعلية
    wires.forEach((w, i) =>
      (['a', 'b'] as const).forEach((s) => {
        const e = w[s];
        if (!Array.isArray(e)) return;
        const ok = sim.joined[`${i}:${s}`];
        ov.circle(e[0], e[1], 5).fill(ok ? 0x16a34a : 0xf59e0b).stroke({ width: 1.8, color: 0xffffff });

        const eh = new Graphics();
        eh.position.set(e[0], e[1]);
        eh.circle(0, 0, 14).fill({ color: 0x000000, alpha: 0.001 });
        eh.eventMode = 'static';
        eh.cursor = 'crosshair';
        eh.hitArea = new Circle(0, 0, 14);
        eh.on('pointerdown', (ev: FederatedPointerEvent) => {
          if (this.pinch?.isPinching) return;
          if (ev.pointerType === 'mouse' && ev.button !== 0) return;
          ev.stopPropagation();
          const p = this.toWorld(ev.global);
          if (this.store.tool === 'wire') {
            this.handleWireToolDown(p, ev.global);
            return;
          }
          this.D = { k: 'wend', i, side: s, p: e };
          this.setCursor('crosshair');
          this.store.select(null, i);
        });
        this.handleL.addChild(eh);
      }),
    );

    if (sel.all) {
      const b = bbox(comps, wires, m);
      if (b) this.dashRect(ov, b.x1 - 6, b.y1 - 6, b.x2 - b.x1 + 12, b.y2 - b.y1 + 12);
    }

    // معاينة السلك الحيّة (في وضع السلك التفاعلي أو السحب من قطب)
    if (this.pendingWire) {
      const { startPos, targetPos, targetKind } = this.pendingWire;
      ov.circle(startPos[0], startPos[1], 6).fill(0x4f46e5).stroke({ width: 2, color: 0xffffff });
      this.dashLine(ov, startPos[0], startPos[1], targetPos[0], targetPos[1], 0x4f46e5, 2.8, 0.85);
      const snapCol = targetKind === 'grid' ? 0xf59e0b : 0x16a34a;
      ov.circle(targetPos[0], targetPos[1], 6.5).fill({ color: snapCol, alpha: 0.25 }).stroke({ width: 2, color: snapCol });
    } else if (tool === 'wire' && this.hoverSnap) {
      const { pos, kind } = this.hoverSnap;
      const snapCol = kind === 'grid' ? 0x4f46e5 : 0x16a34a;
      ov.circle(pos[0], pos[1], 7).fill({ color: snapCol, alpha: 0.2 }).stroke({ width: 1.8, color: snapCol });
    }

    const D = this.D;
    if (D && (D.k === 'wire' || D.k === 'wend')) {
      const aPos = D.k === 'wire' ? termPos(m, D.f) : termPos(m, D.side === 'a' ? wires[D.i].b : wires[D.i].a);
      this.dashLine(ov, aPos[0], aPos[1], D.p[0], D.p[1], 0x4f46e5, 3, 0.7);
      ov.circle(D.p[0], D.p[1], 6).fill({ color: 0x4f46e5, alpha: 0.25 }).stroke({ width: 1.8, color: 0x4f46e5 });
    }

    if (!comps.length && !wires.length) {
      this.label('اسحب العناصر من القائمة الجانبية أو انقر لإضافتها إلى اللوحة', WW / 2, WH / 2, 15, 0x64748b);
    }
  }

  private reading(c: Comp): string {
    return readingOf(c, this.store.sim.results[c.id]);
  }

  private drawFlow() {
    const g = this.flowG;
    g.clear();
    this.flows.forEach(({ pts, f }) => {
      if (Math.abs(f) < 1e-4) return;
      const off = (((this.t * (0.4 + 1.2 * Math.min(1, Math.abs(f))) * Math.sign(f)) % 16) + 16) % 16;
      let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1);
        if (!L) continue;
        for (let d = (((off - acc) % 16) + 16) % 16; d < L; d += 16) g.circle(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L, 2.2);
        acc += L;
      }
    });
    g.fill(0xf59e0b);
  }

  // ---------- التفاعل ----------
  private multi(p: Pt, cs: Comp[], ws: Wire[]): Drag | null {
    const es: { w: Wire; s: 'a' | 'b' }[] = [];
    ws.forEach((w) => (['a', 'b'] as const).forEach((s) => { if (Array.isArray(w[s])) es.push({ w, s }); }));
    const base = cs.map((c) => [c.x, c.y]).concat(es.map((e) => e.w[e.s] as Pt));
    if (!base.length) return null;
    const xs = base.map((a) => a[0]), ys = base.map((a) => a[1]);
    return {
      k: 'multi',
      p0: p,
      mv: false,
      cs: cs.map((c) => [c, c.x, c.y]),
      es: es.map((e) => [e.w, e.s, (e.w[e.s] as Pt)[0], (e.w[e.s] as Pt)[1]]),
      lx: 50 - Math.min(...xs),
      hx: 1050 - Math.max(...xs),
      ly: 50 - Math.min(...ys),
      hy: 610 - Math.max(...ys),
    };
  }

  /** زر التدوير داخل إطار العنصر المحدد (في الزاوية الحرة) */
  private rotPos(c: Comp): Pt {
    if (c.t === 'transistor' || c.t === 'relay') return [c.x + 48, c.y + 48];
    const v = c.r % 180 !== 0;
    return [c.x + (v ? 24 : 42), c.y + (v ? 42 : 24)];
  }

  private rotBtn(g: Graphics, c: Comp) {
    const [bx, by] = this.rotPos(c), r = 4.5, a = 1.2, tx = bx + r * Math.cos(a), ty = by + r * Math.sin(a);
    const n = [Math.cos(a), Math.sin(a)], tg = [-Math.sin(a), Math.cos(a)];
    g.circle(bx, by, 9.5).fill(0x4f46e5).stroke({ width: 1.6, color: 0xffffff });
    g.arc(bx, by, r, -2.4, a).stroke({ width: 1.6, color: 0xffffff, cap: 'round' });
    g.poly([tx + tg[0] * 3.2, ty + tg[1] * 3.2, tx + n[0] * 2.8, ty + n[1] * 2.8, tx - n[0] * 2.8, ty - n[1] * 2.8]).fill(0xffffff);

    const rh = new Graphics();
    rh.position.set(bx, by);
    rh.circle(0, 0, 12).fill({ color: 0x000000, alpha: 0.001 });
    rh.eventMode = 'static';
    rh.cursor = 'pointer';
    rh.hitArea = new Circle(0, 0, 12);
    rh.on('pointerdown', (e: FederatedPointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      this.store.rotate();
    });
    this.handleL.addChild(rh);
  }

  private setCursor(c: string) {
    this.app.stage.cursor = c;
    this.app.canvas.style.cursor = c;
  }

  private updateIdleCursor() {
    if (this.D) return;
    if (this.store.tool === 'wire') this.setCursor('crosshair');
    else this.setCursor(this.vp.vb[2] < WW - 1 ? 'grab' : 'default');
  }

  private handleWireToolDown(p: Pt, globalPt: { x: number; y: number }) {
    const m = mapOf(this.store.comps);
    const hit = resolveWireSnap(this.store.comps, this.store.wires, m, p, 26);
    if (!this.pendingWire) {
      this.pendingWire = {
        startEnd: hit.end,
        startPos: hit.pos,
        targetEnd: hit.end,
        targetPos: hit.pos,
        targetKind: hit.kind,
        downScreen: [globalPt.x, globalPt.y],
        movedFar: false,
      };
      this.redraw();
      return;
    }
    if (keyOf(hit.end) !== keyOf(this.pendingWire.startEnd) && Math.hypot(hit.pos[0] - this.pendingWire.startPos[0], hit.pos[1] - this.pendingWire.startPos[1]) > 5) {
      this.store.connectWire(this.pendingWire.startEnd, hit.end);
      this.pendingWire = null;
      this.redraw();
    }
  }

  private onStageDown = (e: FederatedPointerEvent) => {
    if (this.pinch?.isPinching) return;
    if (e.pointerType === 'mouse' && e.button === 1) {
      if (!this.D) {
        this.D = { k: 'pan', cx: e.global.x, cy: e.global.y, vb: [...this.vp.vb] };
        this.setCursor('grabbing');
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = this.toWorld(e.global);
    if (this.store.tool === 'wire') {
      this.handleWireToolDown(p, e.global);
      return;
    }
    // في حال لم يصب النقر أي عنصر أو سلك: إلغاء التحديد، والتحريك فقط إذا كان العرض مكبّراً وليس هناك سحب نشط
    this.store.select(null, null);
    if (!this.D && this.vp.vb[2] < WW - 1) {
      this.D = { k: 'pan', cx: e.global.x, cy: e.global.y, vb: [...this.vp.vb] };
      this.setCursor('grabbing');
    }
  };

  private onMove = (e: FederatedPointerEvent) => {
    if (this.pinch?.isPinching) return;
    const D = this.D;
    const st = this.store;
    if (D) {
      if (D.k === 'pan') {
        const s = this.vp.scale;
        this.vp.setVB(D.vb[0] - (e.global.x - D.cx) / s, D.vb[1] - (e.global.y - D.cy) / s, D.vb[2]);
        return;
      }
      const p = this.toWorld(e.global), m = mapOf(st.comps);
      if (D.k === 'wire' || D.k === 'wend') {
        const t = snapTarget(st.comps, st.wires, m, p, 24, D.k === 'wend' ? D.i : -1);
        D.p = t ? termPos(m, t) : p;
        this.redraw();
      } else if (D.k === 'move') {
        const c = st.comps.find((c) => c.id === D.id);
        if (!c) return;
        const nx = snapX(p[0] - D.dx), ny = snapY(p[1] - D.dy);
        if (!D.mv && (nx !== D.sx || ny !== D.sy)) {
          st.snap();
          D.mv = true;
        }
        if (D.mv) {
          c.x = nx;
          c.y = ny;
          st.emit();
        }
      } else if (D.k === 'multi') {
        const dx = Math.max(D.lx, Math.min(D.hx, Math.round((p[0] - D.p0[0]) / 25) * 25));
        const dy = Math.max(D.ly, Math.min(D.hy, Math.round((p[1] - D.p0[1]) / 25) * 25));
        if (!D.mv && (dx || dy)) {
          st.snap();
          D.mv = true;
        }
        if (D.mv) {
          D.cs.forEach((a: any) => { a[0].x = a[1] + dx; a[0].y = a[2] + dy; });
          D.es.forEach((a: any) => { a[0][a[1]] = [a[2] + dx, a[3] + dy]; });
          st.emit();
        }
      }
      return;
    }

    if (st.tool === 'wire') {
      const p = this.toWorld(e.global), m = mapOf(st.comps);
      const hit = resolveWireSnap(st.comps, st.wires, m, p, 26);
      this.hoverSnap = hit;
      if (this.pendingWire) {
        this.pendingWire.targetEnd = hit.end;
        this.pendingWire.targetPos = hit.pos;
        this.pendingWire.targetKind = hit.kind;
        if (Math.hypot(e.global.x - this.pendingWire.downScreen[0], e.global.y - this.pendingWire.downScreen[1]) > 18) {
          this.pendingWire.movedFar = true;
        }
      }
      this.setCursor('crosshair');
      this.redraw();
    }
  };

  private onUp = (e: FederatedPointerEvent) => {
    const st = this.store;
    if (st.tool === 'wire' && this.pendingWire) {
      if (e.pointerType === 'mouse' && e.button === 2) return;
      if (this.pendingWire.movedFar) {
        const p = this.toWorld(e.global), m = mapOf(st.comps);
        const hit = resolveWireSnap(st.comps, st.wires, m, p, 26);
        if (
          hit.kind !== 'grid' &&
          keyOf(hit.end) !== keyOf(this.pendingWire.startEnd) &&
          Math.hypot(hit.pos[0] - this.pendingWire.startPos[0], hit.pos[1] - this.pendingWire.startPos[1]) > 10
        ) {
          st.connectWire(this.pendingWire.startEnd, hit.end);
          this.pendingWire = null;
          this.redraw();
        }
      }
      return;
    }

    const D = this.D;
    this.D = null;
    if (!D) return;
    const p = this.toWorld(e.global), m = mapOf(st.comps);
    if (D.k === 'wire') {
      const k = snapTarget(st.comps, st.wires, m, p, 28), o = termPos(m, D.f);
      if (k && keyOf(k) !== D.f) {
        st.connectWire(D.f, k);
      } else if (!k && Math.hypot(p[0] - o[0], p[1] - o[1]) > 45) {
        st.connectWire(D.f, [snapX(p[0]), snapY(p[1])]);
      }
    } else if (D.k === 'wend') {
      const w = st.wires[D.i];
      if (w) {
        const k = snapTarget(st.comps, st.wires, m, p, 28, D.i), other = D.side === 'a' ? w.b : w.a;
        st.snap();
        w[D.side as 'a' | 'b'] = k && keyOf(k) !== keyOf(other) ? k : [snapX(p[0]), snapY(p[1])];
      }
    } else if (D.k === 'move' && !D.mv) {
      const c = st.comps.find((c) => c.id === D.id);
      if (c?.t === 'switch') {
        st.snap();
        c.on = !c.on;
      }
    }
    st.emit();
    this.updateIdleCursor();
  };

  private onWheel = (e: FederatedWheelEvent) => {
    this.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, this.toWorld(e.global));
  };
}
