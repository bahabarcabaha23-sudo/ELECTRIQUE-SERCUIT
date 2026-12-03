import { Application, Circle, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent } from 'pixi.js';
import type { ResidentialStore } from '../../residentialStore';
import { MAINS_VOLTAGE_V } from '../../engine/residential/analyzer';
import { getWireRoomFootprint } from '../../engine/residential/building';
import { defaultLoadPowerW, isResLoadType, CONDUCTOR_META, RES_CATALOG } from '../../engine/residential/catalog';
import {
  resBbox,
  resGeomLinks,
  resKeyOf,
  resMapOf,
  resPolyDist,
  resResolveWireSnap,
  resRotatePtAround,
  resSnapTarget,
  resSnapX,
  resSnapY,
  resTermPos,
  resTerminalsOf,
  resWirePts,
} from '../../engine/residential/geometry';
import type { ResSnapHit } from '../../engine/residential/geometry';
import type { Pt, ResComp, ResEnd, ResWire } from '../../engine/residential/types';
import type { ContextMenuRequest } from '../../education/types';
import { PinchController, Viewport, WH, WW } from '../viewport';
import type { ViewControls } from '../viewMath';
import { RES_COMP_ASSETS } from './residentialAssets';

type Drag = { k: 'wend' | 'wire' | 'move' | 'multi' | 'pan'; [key: string]: any };

interface PendingWire {
  startEnd: ResEnd;
  startPos: Pt;
  targetEnd: ResEnd;
  targetPos: Pt;
  targetKind: ResSnapHit['kind'];
  downScreen: Pt;
  movedFar: boolean;
}

const wireWidthForGauge = (gauge: number): number => {
  if (gauge >= 6) return 4.6;
  if (gauge >= 4) return 4;
  if (gauge >= 2.5) return 3.3;
  return 2.6;
};

/** محرك الرسم والتفاعل (PixiJS v8) لقسم التركيبات الكهربائية السكنية */
export class ResidentialBoard implements ViewControls {
  readonly app = new Application();
  onZoom?: (pct: number, canIn: boolean, canOut: boolean) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;

  private world = new Container();
  private gridG = new Graphics();
  private wireG = new Graphics();
  private wireHitL = new Container();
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
  private hoverSnap: ResSnapHit | null = null;
  private unsub?: () => void;

  private preventWheel = (e: WheelEvent) => e.preventDefault();
  private onContext = (e: MouseEvent) => {
    e.preventDefault();
    if (this.cancelPendingWire(true)) return;
    if (!this.onContextMenuReq) return;
    const p = this.clientToWorld(e.clientX, e.clientY);
    const { comps, wires } = this.store;
    for (let i = comps.length - 1; i >= 0; i--) {
      const c = comps[i];
      const spec = RES_CATALOG[c.t];
      const vert = c.r % 180 !== 0;
      const hw = (vert ? spec.height : spec.width) / 2;
      const hh = (vert ? spec.width : spec.height) / 2;
      if (Math.abs(p[0] - c.x) <= hw && Math.abs(p[1] - c.y) <= hh) {
        this.store.select(c.id, null);
        this.onContextMenuReq({
          kind: 'comp',
          domain: 'residential',
          componentId: c.t,
          label: c.label || spec.name,
          compId: c.id,
          hasToggle: spec.hasToggle,
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }
    }
    const m = resMapOf(comps);
    for (let i = wires.length - 1; i >= 0; i--) {
      const w = wires[i];
      if (resPolyDist(p, resWirePts(m, w)) <= 10) {
        this.store.select(null, i);
        this.onContextMenuReq({
          kind: 'wire',
          domain: 'residential',
          componentId: `wire:${w.role}`,
          label: `موصل ${CONDUCTOR_META[w.role].short} (${w.gauge}mm²)`,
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

  constructor(private store: ResidentialStore) {}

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
      Object.entries(RES_COMP_ASSETS).map(async ([k, meta]) => {
        const img = new Image();
        img.src = meta.imageUrl;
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
    this.overG.eventMode = 'none';
    this.labelL.eventMode = 'none';
    this.labelL.interactiveChildren = false;

    this.world.addChild(
      this.gridG,
      this.wireG,
      this.wireHitL,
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

  zoomAt(f: number, c: Pt) {
    this.vp.zoomAt(f, c);
  }
  zoomCenter(f: number) {
    this.vp.zoomCenter(f);
  }
  resetView() {
    this.vp.resetView();
  }
  fit(): boolean {
    return this.vp.fitBox(this.store.bounds());
  }
  private toWorld(g: { x: number; y: number }): Pt {
    return this.vp.toWorld(g);
  }
  clientToWorld(cx: number, cy: number): Pt {
    return this.vp.clientToWorld(cx, cy);
  }

  private path(g: Graphics, pts: Pt[]) {
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  }

  private dashPoly(g: Graphics, pts: Pt[], color: number, width: number, alpha = 1) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const L = Math.hypot(x2 - x1, y2 - y1);
      for (let d = 0; d < L; d += 12) {
        const e = Math.min(d + 6, L);
        g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(
          x1 + ((x2 - x1) * e) / L,
          y1 + ((y2 - y1) * e) / L,
        );
      }
    }
    g.stroke({ width, color, alpha, cap: 'round' });
  }

  private dashLine(
    g: Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = 0x4f46e5,
    width = 2.5,
    alpha = 0.85,
  ) {
    const L = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 0; d < L; d += 10) {
      const e = Math.min(d + 6, L);
      g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(
        x1 + ((x2 - x1) * e) / L,
        y1 + ((y2 - y1) * e) / L,
      );
    }
    g.stroke({ width, color, alpha, cap: 'round' });
  }

  private dashRect(g: Graphics, x: number, y: number, w: number, h: number, color = 0x4f46e5, width = 1.5) {
    const seg = (x1: number, y1: number, x2: number, y2: number) => {
      const L = Math.hypot(x2 - x1, y2 - y1);
      for (let d = 0; d < L; d += 9) {
        const e = Math.min(d + 5, L);
        g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(
          x1 + ((x2 - x1) * e) / L,
          y1 + ((y2 - y1) * e) / L,
        );
      }
    };
    seg(x, y, x + w, y);
    seg(x + w, y, x + w, y + h);
    seg(x + w, y + h, x, y + h);
    seg(x, y + h, x, y);
    g.stroke({ width, color });
  }

  private label(text: string, x: number, y: number, size = 11, fill = 0x0f172a, ax = 0.5) {
    const t = new Text({
      text,
      style: {
        fontFamily: 'Tajawal, Tahoma, sans-serif',
        fontSize: size,
        fontWeight: '700',
        fill,
        stroke: { color: 0xf8fafc, width: 3 },
      },
    });
    t.anchor.set(ax, 0.5);
    t.position.set(x, y);
    this.labelL.addChild(t);
  }

  private makeWireHit(pts: Pt[], index: number) {
    const hitG = new Graphics();
    const pad = 8;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const nx = (-dy / len) * pad;
      const ny = (dx / len) * pad;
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
    const { comps, wires, sel, tool, activeRole, analysis, safety, focusedAlertId } = this.store;
    const m = resMapOf(comps);
    const gl = resGeomLinks(comps, wires, m);
    const g = this.wireG;
    const ov = this.overG;

    const examLocked = this.store.isExamLocked();
    const focusedAlert =
      !examLocked && focusedAlertId ? safety.alerts.find((a) => a.id === focusedAlertId) : undefined;
    const critCompIds = new Set<string>();
    const warnCompIds = new Set<string>();
    const critWireIdxs = new Set<number>();
    const warnWireIdxs = new Set<number>();

    if (!examLocked) {
      for (const a of safety.alerts) {
        if (a.severity === 'critical') {
          a.compIds.forEach((id) => critCompIds.add(id));
          a.wireIndices.forEach((idx) => critWireIdxs.add(idx));
        } else if (a.severity === 'warning') {
          a.compIds.forEach((id) => warnCompIds.add(id));
          a.wireIndices.forEach((idx) => warnWireIdxs.add(idx));
        }
      }
    }

    g.clear();
    ov.clear();
    this.wireHitL.removeChildren().forEach((c) => c.destroy());
    this.compL.removeChildren().forEach((c) => c.destroy());
    this.handleL.removeChildren().forEach((c) => c.destroy());
    this.labelL.removeChildren().forEach((c) => c.destroy());

    // مناطق الغرف والتوزيع المعماري عند توفر توصيف الغرف (المرحلة الرابعة)
    for (const room of getWireRoomFootprint(comps)) {
      g.roundRect(room.x1, room.y1, room.x2 - room.x1, room.y2 - room.y1, 12)
        .fill({ color: room.meta.colorNum, alpha: 0.038 })
        .stroke({ width: 1.5, color: room.meta.colorNum, alpha: 0.34 });
      this.label(
        `${room.meta.icon} ${room.meta.label}`,
        (room.x1 + room.x2) / 2,
        room.y1 + 11,
        10.5,
        room.meta.colorNum,
      );
    }

    // رسم الموصلات المصنفة (L / N / PE / SW) بألوانها ومقاطعها القياسية وحالة العطل/التيار
    wires.forEach((w, i) => {
      const pts = resWirePts(m, w);
      const on = sel.wire === i || sel.all;
      const wr = analysis.wireResults[w.id];
      const isFocus = focusedAlert?.wireIndices.includes(i) ?? false;
      const isCrit =
        !examLocked && (critWireIdxs.has(i) || wr?.fault === 'short_ln' || wr?.fault === 'short_lpe');
      const isWarn = !examLocked && !isCrit && (warnWireIdxs.has(i) || wr?.fault === 'role_mismatch');
      const hasAlert = isCrit || isWarn || isFocus;
      const baseColor = CONDUCTOR_META[w.role].colorNum;
      const width = wireWidthForGauge(w.gauge) + (on ? 1.2 : 0) + (isFocus ? 0.8 : 0);

      if (on || hasAlert) {
        const haloColor = isCrit ? 0xdc2626 : isWarn ? 0xd97706 : 0x4f46e5;
        this.path(g, pts);
        g.stroke({
          width: width + (isFocus ? 7 : 4.5),
          color: haloColor,
          alpha: isFocus ? 0.48 : hasAlert ? 0.34 : 0.25,
          cap: 'round',
          join: 'round',
        });
      }

      this.path(g, pts);
      g.stroke({ width, color: baseColor, cap: 'round', join: 'round' });

      if (w.role === 'PE') {
        this.dashPoly(g, pts, 0xfacc15, Math.max(1.5, width - 0.8), 0.95);
      }

      if (on || hasAlert) {
        const midIdx = Math.floor((pts.length - 1) / 2);
        const mx = (pts[midIdx][0] + pts[midIdx + 1][0]) / 2;
        const my = (pts[midIdx][1] + pts[midIdx + 1][1]) / 2 - 12;
        const iTxt = wr && wr.currentA > 0.005 ? ` · ${wr.currentA.toFixed(2)}A` : '';
        this.label(
          `${w.role} · ${w.gauge}mm²${iTxt}`,
          mx,
          my,
          9.5,
          isCrit ? 0xdc2626 : isWarn ? 0xb45309 : baseColor,
        );
      }

      this.makeWireHit(pts, i);
    });

    // رسم عناصر التركيب وأقطابها المعرّفة بالأدوار وحالة الطاقة والفصل
    comps.forEach((c) => {
      const spec = RES_CATALOG[c.t];
      const vert = c.r % 180 !== 0;
      const hw = (vert ? spec.height : spec.width) / 2;
      const hh = (vert ? spec.width : spec.height) / 2;
      const cRes = analysis.compResults[c.id];
      const trippedAuto = cRes && cRes.trippedBy !== 'none' && cRes.trippedBy !== 'manual';
      const effectiveOn =
        c.t === 'teleruptor' || c.t === 'timer_stair'
          ? Boolean(cRes?.active)
          : c.t === 'main_breaker' || c.t === 'rcd' || c.t === 'mcb'
            ? c.on !== false && !trippedAuto
            : Boolean(c.on);

      // توهج الإضاءة أو التغذية عند تشغيل الحمل
      if (c.t === 'lamp' && cRes?.active) {
        ov.circle(c.x, c.y, 35).fill({ color: 0xfef08a, alpha: 0.42 });
        ov.circle(c.x, c.y, 26).stroke({ width: 2.2, color: 0xf59e0b, alpha: 0.88 });
      } else if (isResLoadType(c.t) && cRes?.active) {
        ov.roundRect(c.x - hw + 6, c.y - hh + 6, hw * 2 - 12, hh * 2 - 12, 8).stroke({
          width: 2.2,
          color: 0x16a34a,
          alpha: 0.72,
        });
      }

      const box = new Container();
      box.position.set(c.x, c.y);
      box.eventMode = 'static';
      box.cursor = tool === 'wire' ? 'crosshair' : spec.hasToggle ? 'pointer' : 'grab';
      box.hitArea = new Rectangle(-hw, -hh, hw * 2, hh * 2);

      const content = new Container();
      content.rotation = (c.r * Math.PI) / 180;

      const bw = c.t === 'junction_box' ? 58 : Math.max(46, spec.width - 38);
      const bh = c.t === 'junction_box' ? 58 : Math.max(34, spec.height - 14);

      const leadG = new Graphics();
      resTerminalsOf(c).forEach((term) => {
        const singleAccepted = term.accepted?.length === 1 ? term.accepted[0] : undefined;
        const leadCol = singleAccepted
          ? CONDUCTOR_META[singleAccepted].colorNum
          : term.role.startsWith('L') || term.role === 'COM'
            ? CONDUCTOR_META.L.colorNum
            : term.role.startsWith('N')
              ? CONDUCTOR_META.N.colorNum
              : term.role.startsWith('PE')
                ? CONDUCTOR_META.PE.colorNum
                : 0x64748b;
        const sx = Math.max(-bw / 2, Math.min(bw / 2, term.pos[0]));
        const sy = Math.max(-bh / 2, Math.min(bh / 2, term.pos[1]));
        leadG.moveTo(sx, sy).lineTo(term.pos[0], term.pos[1]).stroke({ width: 2.4, color: leadCol, cap: 'round' });
      });
      content.addChild(leadG);

      const cardG = new Graphics();
      const cardFill =
        trippedAuto
          ? 0xfef2f2
          : c.t === 'lamp' && cRes?.active
            ? 0xfffbeb
            : spec.hasToggle && effectiveOn
              ? 0xf8fafc
              : 0xffffff;
      const cardBorder =
        trippedAuto
          ? 0xdc2626
          : cRes?.active || (spec.hasToggle && effectiveOn)
            ? 0x16a34a
            : 0xcbd5e1;
      cardG
        .roundRect(-bw / 2, -bh / 2, bw, bh, 8)
        .fill({ color: cardFill })
        .stroke({ width: 1.6, color: cardBorder });
      content.addChild(cardG);

      const photoTex = this.tex[c.t];
      if (photoTex) {
        const sp = new Sprite(photoTex);
        sp.anchor.set(0.5);
        const pad = bw <= 58 || bh <= 40 ? 6 : 10;
        const s = Math.min((bw - pad) / photoTex.width, (bh - pad) / photoTex.height);
        sp.scale.set(s);
        if (((c.r % 360) + 360) % 360 === 180) {
          sp.rotation = Math.PI;
        }
        sp.alpha = spec.hasToggle && !effectiveOn ? (trippedAuto ? 0.52 : 0.76) : 1;
        content.addChild(sp);
      }

      if (spec.hasToggle) {
        const badgeTxt =
          c.t === 'switch_2way'
            ? c.way === 'B'
              ? 'L2'
              : 'L1'
            : c.t === 'switch_intermediate'
              ? c.on
                ? '×'
                : '='
              : trippedAuto
                ? 'TRIP'
                : effectiveOn
                  ? 'ON'
                  : 'OFF';
        const badgeCol = trippedAuto
          ? 0xdc2626
          : c.t === 'switch_2way'
            ? c.way === 'B'
              ? 0x0f766e
              : 0x4f46e5
            : effectiveOn
              ? 0x16a34a
              : 0x64748b;
        const pw = badgeTxt.length >= 4 ? 26 : 20;
        const ph = 11;
        const bx = bw / 2 - pw / 2 - 3;
        const by = -bh / 2 + ph / 2 + 3;
        const pill = new Container();
        pill.position.set(bx, by);
        pill.rotation = -content.rotation;
        const pg = new Graphics();
        pg.roundRect(-pw / 2, -ph / 2, pw, ph, 4).fill({ color: badgeCol });
        const pt = new Text({
          text: badgeTxt,
          style: {
            fontFamily: 'Arial, sans-serif',
            fontSize: 7.5,
            fontWeight: '800',
            fill: 0xffffff,
          },
        });
        pt.anchor.set(0.5);
        pill.addChild(pg, pt);
        content.addChild(pill);
      }

      box.addChild(content);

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
        this.setCursor(spec.hasToggle ? 'pointer' : 'grabbing');
        this.store.select(c.id, null);
      });

      this.compL.addChild(box);

      if (sel.all || sel.comp === c.id) {
        this.dashRect(ov, c.x - hw - 4, c.y - hh - 4, (hw + 4) * 2, (hh + 4) * 2);
      }

      const isFocus = focusedAlert?.compIds.includes(c.id) ?? false;
      const isCrit = critCompIds.has(c.id);
      const isWarn = !isCrit && warnCompIds.has(c.id);
      if (isCrit || isWarn || isFocus) {
        const alertColor = isCrit ? 0xdc2626 : isWarn ? 0xd97706 : 0x4f46e5;
        if (isFocus) {
          ov.roundRect(c.x - hw - 11, c.y - hh - 11, (hw + 11) * 2, (hh + 11) * 2, 10).stroke({
            width: 3,
            color: alertColor,
            alpha: 0.85,
          });
        } else {
          this.dashRect(ov, c.x - hw - 8, c.y - hh - 8, (hw + 8) * 2, (hh + 8) * 2, alertColor, 2.2);
        }
      }

      resTerminalsOf(c).forEach((term) => {
        const key = `${c.id}.${term.id}`;
        const q = resTermPos(m, key);
        const singleAccepted = term.accepted?.length === 1 ? term.accepted[0] : undefined;
        const col =
          singleAccepted
            ? CONDUCTOR_META[singleAccepted].colorNum
            : term.role.startsWith('L') || term.role === 'COM'
              ? CONDUCTOR_META.L.colorNum
              : term.role.startsWith('N')
                ? CONDUCTOR_META.N.colorNum
                : term.role.startsWith('PE')
                  ? CONDUCTOR_META.PE.colorNum
                  : 0x4f46e5;

        ov.circle(q[0], q[1], 4.8).fill(col).stroke({ width: 1.8, color: 0xffffff });

        const dx = q[0] - c.x;
        const dy = q[1] - c.y;
        const lx = Math.abs(dx) >= Math.abs(dy) ? q[0] : q[0] + Math.sign(dx || 1) * 11;
        const ly =
          Math.abs(dx) >= Math.abs(dy)
            ? q[1] + (dy < 0 ? -10 : 10)
            : q[1] + Math.sign(dy || 1) * 11;
        this.label(term.label, lx, ly, 8.8, col);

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

      if (!sel.all && sel.comp === c.id && tool !== 'wire') this.rotBtn(ov, c, hw, hh);

      const topText = this.compBadge(c);
      if (topText) {
        this.label(topText, c.x, c.y - hh - 13, 10.5, 0x0f172a);
      }

      if (trippedAuto) {
        const tripText =
          cRes.trippedBy === 'overload'
            ? '⚡ فصل زيادة حمل'
            : cRes.trippedBy === 'earth_fault'
              ? '⚡ فصل تسرب/تأريض'
              : '⚡ فصل قِصر';
        this.label(tripText, c.x, c.y + hh + 14, 9.5, 0xdc2626);
      } else if (!examLocked && cRes?.liveDirectlyOnLoad) {
        this.label('⚠ طور حي دائم (قاطعة على N)', c.x, c.y - hh - 26, 9.5, 0xdc2626);
      } else if (cRes && isResLoadType(c.t) && cRes.active) {
        this.label(`${MAINS_VOLTAGE_V}V · ${cRes.currentA.toFixed(2)}A`, c.x, c.y - hh - 26, 9.5, 0x15803d);
      } else if (cRes && c.t === 'teleruptor' && cRes.active) {
        this.label('⚡ ملف منشّط (تماس مغلق)', c.x, c.y + hh + 14, 9.5, 0x0f766e);
      } else if (cRes && c.t === 'timer_stair' && cRes.active) {
        this.label(`⏱ مؤقت نشط (${c.delayMin ?? 2}m)`, c.x, c.y + hh + 14, 9.5, 0x7c3aed);
      }
    });

    // نهايات الأسلاك الحرة
    wires.forEach((w, i) =>
      (['a', 'b'] as const).forEach((s) => {
        const e = w[s];
        if (!Array.isArray(e)) return;
        const ok = gl.joined[`${i}:${s}`];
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
      const b = resBbox(comps, wires, m);
      if (b) this.dashRect(ov, b.x1 - 6, b.y1 - 6, b.x2 - b.x1 + 12, b.y2 - b.y1 + 12);
    }

    const activeColor = CONDUCTOR_META[activeRole].colorNum;
    if (this.pendingWire) {
      const { startPos, targetPos, targetKind } = this.pendingWire;
      ov.circle(startPos[0], startPos[1], 6).fill(activeColor).stroke({ width: 2, color: 0xffffff });
      this.dashLine(ov, startPos[0], startPos[1], targetPos[0], targetPos[1], activeColor, 2.8, 0.9);
      const snapCol = targetKind === 'grid' ? 0xf59e0b : 0x16a34a;
      ov.circle(targetPos[0], targetPos[1], 6.5).fill({ color: snapCol, alpha: 0.25 }).stroke({ width: 2, color: snapCol });
    } else if (tool === 'wire' && this.hoverSnap) {
      const { pos, kind } = this.hoverSnap;
      const snapCol = kind === 'grid' ? activeColor : 0x16a34a;
      ov.circle(pos[0], pos[1], 7).fill({ color: snapCol, alpha: 0.2 }).stroke({ width: 1.8, color: snapCol });
    }

    const D = this.D;
    if (D && (D.k === 'wire' || D.k === 'wend')) {
      const aPos = D.k === 'wire' ? resTermPos(m, D.f) : resTermPos(m, D.side === 'a' ? wires[D.i].b : wires[D.i].a);
      this.dashLine(ov, aPos[0], aPos[1], D.p[0], D.p[1], activeColor, 3, 0.8);
      ov.circle(D.p[0], D.p[1], 6).fill({ color: activeColor, alpha: 0.25 }).stroke({ width: 1.8, color: activeColor });
    }

    if (!comps.length && !wires.length) {
      this.label(
        'اسحب عناصر التركيب السكني من القائمة أو حمّل نموذج البداية من شريط الأدوات',
        WW / 2,
        WH / 2,
        14.5,
        0x64748b,
      );
    }
  }

  private compBadge(c: ResComp): string {
    const base = c.label || RES_CATALOG[c.t].name;
    if (c.t === 'mcb' || c.t === 'main_breaker') return `${base} (${c.ratingA ?? 16}A)`;
    if (c.t === 'rcd') return `${base} (${c.ratingA ?? 40}A / ${c.sensitivityMa ?? 30}mA)`;
    if (c.t === 'timer_stair') return `${base} (${c.delayMin ?? 2}m)`;
    if (isResLoadType(c.t)) return `${base} (${c.powerW ?? defaultLoadPowerW(c.t)}W)`;
    return base;
  }

  private multi(p: Pt, cs: ResComp[], ws: ResWire[]): Drag | null {
    const es: { w: ResWire; s: 'a' | 'b' }[] = [];
    ws.forEach((w) =>
      (['a', 'b'] as const).forEach((s) => {
        if (Array.isArray(w[s])) es.push({ w, s });
      }),
    );
    const base = cs.map((c) => [c.x, c.y]).concat(es.map((e) => e.w[e.s] as Pt));
    if (!base.length) return null;
    const xs = base.map((a) => a[0]);
    const ys = base.map((a) => a[1]);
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

  private rotBtn(g: Graphics, c: ResComp, hw: number, hh: number) {
    const bx = c.x + hw - 8;
    const by = c.y + hh - 8;
    const r = 4.5;
    const startAngle = -2.4;
    const a = 1.2;
    const tx = bx + r * Math.cos(a);
    const ty = by + r * Math.sin(a);
    const n = [Math.cos(a), Math.sin(a)];
    const tg = [-Math.sin(a), Math.cos(a)];
    g.circle(bx, by, 9.5).fill(0x4f46e5).stroke({ width: 1.6, color: 0xffffff });
    g.moveTo(bx + r * Math.cos(startAngle), by + r * Math.sin(startAngle));
    g.arc(bx, by, r, startAngle, a).stroke({ width: 1.6, color: 0xffffff, cap: 'round' });
    g.poly([
      tx + tg[0] * 3.2,
      ty + tg[1] * 3.2,
      tx + n[0] * 2.8,
      ty + n[1] * 2.8,
      tx - n[0] * 2.8,
      ty - n[1] * 2.8,
    ]).fill(0xffffff);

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
    const m = resMapOf(this.store.comps);
    const hit = resResolveWireSnap(this.store.comps, this.store.wires, m, p, 26);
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
    if (
      resKeyOf(hit.end) !== resKeyOf(this.pendingWire.startEnd) &&
      Math.hypot(hit.pos[0] - this.pendingWire.startPos[0], hit.pos[1] - this.pendingWire.startPos[1]) > 5
    ) {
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
      const p = this.toWorld(e.global);
      const m = resMapOf(st.comps);
      if (D.k === 'wire' || D.k === 'wend') {
        const t = resSnapTarget(st.comps, st.wires, m, p, 24, D.k === 'wend' ? D.i : -1);
        D.p = t ? resTermPos(m, t) : p;
        this.redraw();
      } else if (D.k === 'move') {
        const c = st.comps.find((item) => item.id === D.id);
        if (!c) return;
        const nx = resSnapX(p[0] - D.dx);
        const ny = resSnapY(p[1] - D.dy);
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
          D.cs.forEach((a: any) => {
            a[0].x = a[1] + dx;
            a[0].y = a[2] + dy;
          });
          D.es.forEach((a: any) => {
            a[0][a[1]] = [a[2] + dx, a[3] + dy];
          });
          st.emit();
        }
      }
      return;
    }

    if (st.tool === 'wire') {
      const p = this.toWorld(e.global);
      const m = resMapOf(st.comps);
      const hit = resResolveWireSnap(st.comps, st.wires, m, p, 26);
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
        const p = this.toWorld(e.global);
        const m = resMapOf(st.comps);
        const hit = resResolveWireSnap(st.comps, st.wires, m, p, 26);
        if (
          hit.kind !== 'grid' &&
          resKeyOf(hit.end) !== resKeyOf(this.pendingWire.startEnd) &&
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
    const p = this.toWorld(e.global);
    const m = resMapOf(st.comps);
    if (D.k === 'wire') {
      const k = resSnapTarget(st.comps, st.wires, m, p, 28);
      const o = resTermPos(m, D.f);
      if (k && resKeyOf(k) !== D.f) {
        st.connectWire(D.f, k);
      } else if (!k && Math.hypot(p[0] - o[0], p[1] - o[1]) > 45) {
        st.connectWire(D.f, [resSnapX(p[0]), resSnapY(p[1])]);
      }
    } else if (D.k === 'wend') {
      const w = st.wires[D.i];
      if (w) {
        const k = resSnapTarget(st.comps, st.wires, m, p, 28, D.i);
        const other = D.side === 'a' ? w.b : w.a;
        st.snap();
        w[D.side as 'a' | 'b'] = k && resKeyOf(k) !== resKeyOf(other) ? k : [resSnapX(p[0]), resSnapY(p[1])];
      }
    } else if (D.k === 'move' && !D.mv) {
      const c = st.comps.find((item) => item.id === D.id);
      if (c && RES_CATALOG[c.t].hasToggle) {
        st.toggleComp(c.id);
        this.updateIdleCursor();
        return;
      }
    }
    st.emit();
    this.updateIdleCursor();
  };

  private onWheel = (e: FederatedWheelEvent) => {
    this.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, this.toWorld(e.global));
  };
}
