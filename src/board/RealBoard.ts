import { Application, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent } from 'pixi.js';
import type { CircuitStore } from '../store';
import type { Comp, Pt } from '../engine/types';
import { NAMES } from '../engine/types';
import type { ContextMenuRequest } from '../education/types';
import { colorBands } from '../engine/colorCode';
import { wireFlows } from '../engine/flow';
import { fI, fVs, readingOf } from '../engine/format';
import { keyOf, mapOf, polyDist, termIndices, termPos, wirePts } from '../engine/geometry';
import { AMMETER_RANGES, RESISTOR_VALUES, VOLTMETER_RANGES } from '../engine/options';
import { pickRange } from '../engine/status';
import { preloadRealTextures, realSymbolKey } from './realSymbols';
import { PinchController, Viewport, WH, WW } from './viewport';
import type { ViewControls } from './viewMath';

interface MeterAnim {
  id: string;
  cx: number;
  cy: number;
  targetDeg: number;
  reversed: boolean;
}

interface CompArrowAnim {
  id: string;
  x: number;
  y: number;
  ux: number;
  uy: number;
  speed: number;
}

interface ActiveAnim {
  t: 'motor' | 'bell' | 'buzzer';
  x: number;
  y: number;
  ux: number;
  uy: number;
  intensity: number;
}

/** لوحة «العرض الواقعي» للقراءة والتشغيل: أجهزة واقعية، أسلاك ملونة، إبر متحركة، وأسهم تيار */
export class RealBoard implements ViewControls {
  readonly app = new Application();
  onZoom?: (pct: number, canIn: boolean, canOut: boolean) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
  private world = new Container();
  private bgG = new Graphics();
  private wireG = new Graphics();
  private compL = new Container();
  private glowG = new Graphics();
  private meterG = new Graphics();
  private flowG = new Graphics();
  private labelL = new Container();
  private scalableLabels: Text[] = [];
  private tex: Record<string, Texture> = {};
  private vp = new Viewport(this.app, this.world, 800);
  private pinch?: PinchController;
  private host?: HTMLElement;
  private ro?: ResizeObserver;
  private destroyed = false;
  private paused = false;
  private unsub?: () => void;

  private pan: { cx: number; cy: number; vb: [number, number, number] } | null = null;
  private userNavigated = false;
  private lastTopo = '';

  private electronMode = false;
  private t = 0;
  private flows: { pts: Pt[]; f: number }[] = [];
  private compArrows: CompArrowAnim[] = [];
  private activeAnims: ActiveAnim[] = [];
  private meters: MeterAnim[] = [];
  private needleDeg: Record<string, number> = {};

  private onContext = (e: MouseEvent) => {
    e.preventDefault();
    if (!this.onContextMenuReq) return;
    const p = this.vp.clientToWorld(e.clientX, e.clientY);
    const { comps, wires } = this.store;
    for (let i = comps.length - 1; i >= 0; i--) {
      const c = comps[i];
      const upright = c.t === 'lamp' || c.t === 'ammeter' || c.t === 'voltmeter' || c.t === 'bell';
      const tall = c.t === 'transistor' || c.t === 'relay';
      const vert = c.r % 180 !== 0;
      const hw = upright || tall ? 52 : vert ? 28 : 52;
      const hh = upright || tall ? 52 : vert ? 52 : 28;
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
    if (this.pan) {
      this.pan = null;
      this.updateCursor();
    }
  };

  constructor(private store: CircuitStore) {}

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

    this.tex = await preloadRealTextures();
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }

    host.appendChild(this.app.canvas);

    // خلفية المختبر الواقعي (سطح عمل فاتح منقّط برصانة)
    this.bgG.rect(0, 0, WW, WH).fill(0xf8fafc).stroke({ width: 1.5, color: 0xe2e8f0 });
    for (let x = 25; x < WW; x += 25) {
      for (let y = 25; y < WH; y += 25) this.bgG.circle(x, y, 0.85);
      this.bgG.fill(0xdbe4ef);
    }

    this.bgG.eventMode = 'none';
    this.wireG.eventMode = 'none';
    this.glowG.eventMode = 'none';
    this.meterG.eventMode = 'none';
    this.flowG.eventMode = 'none';
    this.labelL.eventMode = 'none';
    this.labelL.interactiveChildren = false;

    this.world.addChild(
      this.bgG,
      this.wireG,
      this.glowG,
      this.compL,
      this.meterG,
      this.flowG,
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
        this.userNavigated = true;
        this.pan = null;
        this.updateCursor();
      },
      () => this.updateLabelScale(),
    );

    this.vp.onZoom = (pct, canIn, canOut) => {
      this.updateLabelScale();
      this.onZoom?.(pct, canIn, canOut);
    };

    this.ro = new ResizeObserver(() => {
      if (this.destroyed || !host.clientWidth || !host.clientHeight) return;
      this.app.resize();
      if (!this.userNavigated) {
        if (!this.vp.fit(this.store.comps, this.store.wires, 38)) this.vp.applyView();
      } else {
        this.vp.applyView();
      }
      this.updateLabelScale();
    });
    this.ro.observe(host);

    this.app.ticker.add((tk) => {
      if (this.destroyed || this.paused) return;
      this.t += tk.deltaTime;
      this.animateNeedles(tk.deltaTime);
      this.drawActiveEffects();
      this.drawFlow();
    });

    this.unsub = this.store.subscribe(() => {
      if (this.destroyed) return;
      this.redraw();
    });

    this.fit();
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
      if (!this.userNavigated) {
        if (!this.vp.fit(this.store.comps, this.store.wires, 38)) this.vp.applyView();
      } else {
        this.vp.applyView();
      }
      this.updateLabelScale();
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
      // تجاهل أخطاء التدمير المزدوج إن لم يكتمل init
    }
  }

  private preventWheel = (e: WheelEvent) => e.preventDefault();

  setElectronMode(on: boolean) {
    if (this.electronMode === on) return;
    this.electronMode = on;
  }

  zoomCenter(f: number) {
    this.userNavigated = true;
    this.vp.zoomCenter(f);
    this.updateLabelScale();
    this.updateCursor();
  }

  resetView() {
    this.userNavigated = true;
    this.vp.resetView();
    this.updateLabelScale();
    this.updateCursor();
  }

  fit(): boolean {
    this.userNavigated = false;
    const ok = this.vp.fit(this.store.comps, this.store.wires, 38);
    if (!ok) this.vp.resetView();
    this.updateLabelScale();
    this.updateCursor();
    return ok;
  }

  private updateLabelScale() {
    const s = this.vp.scale || 1;
    // ضمان بقاء الخط على الشاشة بحد أدنى ~12px بعد الملاءمة
    const k = Math.max(0.85, Math.min(2.3, 1 / s));
    for (let i = 0; i < this.scalableLabels.length; i++) {
      this.scalableLabels[i].scale.set(k);
    }
  }

  private addLabel(
    text: string,
    x: number,
    y: number,
    opts?: { size?: number; fill?: number; ax?: number; scalable?: boolean; strokeColor?: number; mono?: boolean },
  ): Text {
    const t = new Text({
      text,
      style: {
        fontFamily: opts?.mono ? 'ui-monospace, Consolas, monospace' : 'Tajawal, Tahoma, sans-serif',
        fontSize: opts?.size ?? 12.5,
        fontWeight: '700',
        fill: opts?.fill ?? 0x0f172a,
        stroke: opts?.strokeColor !== undefined ? { color: opts.strokeColor, width: 3 } : undefined,
      },
    });
    t.anchor.set(opts?.ax ?? 0.5, 0.5);
    t.position.set(x, y);
    this.labelL.addChild(t);
    if (opts?.scalable !== false) this.scalableLabels.push(t);
    return t;
  }

  private addBadge(text: string, x: number, y: number, bg: number, fg: number) {
    const padX = 7;
    const txt = new Text({
      text,
      style: { fontFamily: 'Tajawal, Tahoma, sans-serif', fontSize: 11.5, fontWeight: '800', fill: fg },
    });
    txt.anchor.set(0.5);
    const w = txt.width + padX * 2;
    const h = 20;
    const box = new Container();
    box.position.set(x, y);
    const bgG = new Graphics();
    bgG.roundRect(-w / 2, -h / 2, w, h, 5).fill(bg).stroke({ width: 1.2, color: 0xffffff });
    box.addChild(bgG, txt);
    this.labelL.addChild(box);
    const s = this.vp.scale || 1;
    box.scale.set(Math.max(0.9, Math.min(2.2, 1 / s)));
  }

  redraw() {
    const { comps, wires, sim } = this.store;
    const m = mapOf(comps);

    const topoSig = JSON.stringify([
      comps.map((c) => [c.id, c.x, c.y, c.r]),
      wires.map((w) => [w.a, w.b, w.corner ?? '']),
    ]);
    if (!this.userNavigated && topoSig !== this.lastTopo) {
      this.lastTopo = topoSig;
      this.vp.fit(comps, wires, 38);
    }

    this.wireG.clear();
    this.glowG.clear();
    this.meterG.clear();
    this.compL.removeChildren().forEach((c) => c.destroy());
    this.labelL.removeChildren().forEach((c) => c.destroy());
    this.scalableLabels = [];
    this.meters = [];
    this.compArrows = [];
    this.activeAnims = [];

    const isClosed = sim.status === 'closed';

    // تحديد شبكات قطبي المولد (الموجب والسالب) عبر sim.rootOf
    const posRoots = new Set<string>();
    const negRoots = new Set<string>();
    comps.forEach((c) => {
      if (c.t !== 'battery') return;
      posRoots.add(sim.rootOf(`${c.id}.1`));
      negRoots.add(sim.rootOf(`${c.id}.0`));
    });

    const wireColor = (root: string): number => {
      if (posRoots.has(root)) return 0xdc2626;
      if (negRoots.has(root)) return 0x334155;
      return 0x2563eb;
    };

    // إحصاء درجة التوصيل عند كل نقطة لرسم عقد اللحام والمشابك المعدنية
    const degree: Record<string, { pt: Pt; count: number }> = {};
    const addDeg = (k: string, pt: Pt) => {
      if (!degree[k]) degree[k] = { pt, count: 0 };
      degree[k].count++;
    };
    comps.forEach((c) => {
      termIndices(c.t).forEach((j) => addDeg(`${c.id}.${j}`, termPos(m, `${c.id}.${j}`)));
    });

    // 1) رسم الأسلاك بمسارين (غلاف خارجي داكن + قلب معزول ملوّن حسب قطبية الشبكة)
    const wg = this.wireG;
    wires.forEach((w) => {
      const pts = wirePts(m, w);
      const r = sim.rootOf(keyOf(w.a));
      const col = wireColor(r);

      wg.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) wg.lineTo(pts[i][0], pts[i][1]);
      wg.stroke({ width: 7.4, color: 0x0f172a, cap: 'round', join: 'round' });

      wg.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) wg.lineTo(pts[i][0], pts[i][1]);
      wg.stroke({ width: 4.2, color: col, cap: 'round', join: 'round' });

      // أطراف التوصيل والمشابك الصغيرة عند نهايات السلك
      const pa = pts[0], pb = pts[pts.length - 1];
      addDeg(keyOf(w.a), pa);
      addDeg(keyOf(w.b), pb);
      [pa, pb].forEach((pt) => {
        wg.circle(pt[0], pt[1], 4.2).fill(0x94a3b8).stroke({ width: 1.4, color: 0x0f172a });
      });
    });

    // نقاط التفرّع / العقد المشتركة
    Object.values(degree).forEach(({ pt, count }) => {
      if (count >= 3) {
        wg.circle(pt[0], pt[1], 5.6).fill(0x0f172a).stroke({ width: 1.8, color: 0xf8fafc });
        wg.circle(pt[0], pt[1], 2.5).fill(0xfbbf24);
      }
    });

    // حساب تدفقات الأسلاك عند الإغلاق فقط
    const fl = isClosed ? wireFlows(comps, wires, sim) : wires.map(() => 0);
    this.flows = wires.map((w, i) => ({ pts: wirePts(m, w), f: fl[i] }));

    // 2) رسم الأجهزة الواقعية
    comps.forEach((c) => {
      const res = sim.results[c.id];
      const p0 = termPos(m, `${c.id}.0`);
      const p1 = termPos(m, `${c.id}.1`);
      const upright = c.t === 'lamp' || c.t === 'ammeter' || c.t === 'voltmeter' || c.t === 'bell';

      // أسلاك/أطراف توصيل ديناميكية للأجهزة التي تبقى قائمة
      if (upright) {
        this.drawUprightLeads(wg, c, p0, p1);
      }

      // توهج المصباح الفيزيائي عند التشغيل
      if (c.t === 'lamp' && isClosed && (res?.o ?? 0) > 0.01) {
        this.drawLampGlow(c, res.o, sim.overvolt.includes(c.id));
      }

      const box = new Container();
      box.position.set(c.x, c.y);

      const sp = new Sprite(this.tex[realSymbolKey(c, !!res?.active)]);
      sp.anchor.set(0.5);
      sp.scale.set(0.5);
      sp.rotation = upright ? 0 : (c.r * Math.PI) / 180;
      box.addChild(sp);

      // إذا كانت قيمة المقاومة مخصصة ليست من القائمة الافتراضية، نرسم حلقاتها بدقة
      if (c.t === 'resistor' && !RESISTOR_VALUES.includes((c.R ?? 100) as (typeof RESISTOR_VALUES)[number])) {
        const bandsG = new Graphics();
        const bands = colorBands(c.R ?? 100);
        const bx = [-15, -6, 3, 14];
        bandsG.roundRect(-20, -10.5, 40, 21, 2).fill(0xf3dcb3);
        bands.forEach((b, idx) => {
          bandsG.roundRect(bx[idx], -10, 4.5, 20, 0.8).fill(b.hex).stroke({ width: 0.6, color: 0x0f172a, alpha: 0.25 });
        });
        bandsG.rotation = (c.r * Math.PI) / 180;
        box.addChild(bandsG);
      }

      // القاطعة قابلة للنقر مباشرة لتشغيل الدارة وإيقافها
      if (c.t === 'switch') {
        const vert = c.r % 180 !== 0;
        box.eventMode = 'static';
        box.cursor = 'pointer';
        box.hitArea = new Rectangle(vert ? -28 : -52, vert ? -52 : -28, vert ? 56 : 104, vert ? 104 : 56);
        box.on('pointerdown', (e: FederatedPointerEvent) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          e.stopPropagation();
          this.store.toggleSwitch(c.id);
        });
      }

      this.compL.addChild(box);

      // أقطاب البطارية (+ الأحمر عند .1، − الأسود عند .0)
      if (c.t === 'battery') {
        const ux = (p1[0] - c.x) / 50;
        const uy = (p1[1] - c.y) / 50;
        this.addLabel('+', c.x + ux * 40 - uy * 15, c.y + uy * 40 + ux * 15, {
          size: 13.5, fill: 0xdc2626, strokeColor: 0xf8fafc,
        });
        this.addLabel('−', c.x - ux * 40 - uy * 15, c.y - uy * 40 + ux * 15, {
          size: 13.5, fill: 0x0f172a, strokeColor: 0xf8fafc,
        });
      }

      if (c.t === 'transistor') {
        const pinNames = ['B', 'C', 'E'];
        const pinCols = [0x0d9488, 0xdc2626, 0x2563eb];
        termIndices(c.t).forEach((j) => {
          const qp = termPos(m, `${c.id}.${j}`);
          const dx = qp[0] - c.x, dy = qp[1] - c.y;
          const len = Math.hypot(dx, dy) || 1;
          this.addLabel(pinNames[j], c.x + dx * 0.65 - (dy / len) * 11, c.y + dy * 0.65 + (dx / len) * 11, {
            size: 10.5, fill: pinCols[j], strokeColor: 0xf8fafc, scalable: false,
          });
        });
      }

      // أجهزة القياس: مينا تدريجي + عيار تلقائي + إبرة سلسة + شاشة رقمية + تنبيه عكس القطبين
      if (c.t === 'ammeter' || c.t === 'voltmeter') {
        const isAmp = c.t === 'ammeter';
        const rawVal = isClosed ? (isAmp ? res?.i ?? 0 : res?.dv ?? 0) : 0;
        const absVal = Math.abs(rawVal);
        const range = pickRange(absVal, isAmp ? AMMETER_RANGES : VOLTMETER_RANGES);
        const reversed = isClosed && sim.reversed.includes(c.id);
        const zeroDeg = -135;
        const maxDeg = -45;
        const targetDeg = !isClosed
          ? zeroDeg
          : reversed || rawVal < -1e-6
            ? -152
            : zeroDeg + Math.min(1, absVal / range) * (maxDeg - zeroDeg);

        if (this.needleDeg[c.id] === undefined) this.needleDeg[c.id] = targetDeg;
        this.meters.push({ id: c.id, cx: c.x, cy: c.y, targetDeg, reversed });
        this.drawMeterDial(c.x, c.y, isAmp ? 'A' : 'V', range, isAmp);

        // الشاشة الرقمية أسفل المينا
        const lcdTxt = isAmp ? fI(rawVal) : fVs(rawVal);
        this.addLabel(lcdTxt, c.x, c.y + 17, {
          size: 8.8,
          fill: reversed ? 0xfca5a5 : 0x4ade80,
          scalable: false,
          mono: true,
        });

        // تسمية القطبين + و COM
        this.addLabel('+', c.x - 18, c.y + 33, { size: 7.5, fill: 0xdc2626, scalable: false });
        this.addLabel('COM', c.x + 18, c.y + 33, { size: 6.2, fill: 0x0f172a, scalable: false });

        if (reversed) {
          this.addBadge('⚠ اقلب أقطاب الجهاز', c.x, c.y - 61, 0xdc2626, 0xffffff);
        }
      }

      if (c.t === 'lamp' && isClosed && sim.overvolt.includes(c.id)) {
        this.addBadge('⚠ توتر زائد', c.x, c.y - 59, 0xd97706, 0xffffff);
      }
      if ((c.t === 'motor' || c.t === 'bell' || c.t === 'buzzer') && isClosed && res?.active) {
        const ux = (p1[0] - p0[0]) / 100;
        const uy = (p1[1] - p0[1]) / 100;
        this.activeAnims.push({ t: c.t, x: c.x, y: c.y, ux, uy, intensity: res.o || 0.7 });
        if (c.t === 'bell') this.addBadge('🔔 يرن', c.x, c.y - 60, 0x0d9488, 0xffffff);
        else if (c.t === 'buzzer') this.addBadge('🔊 صوت نشط', c.x, c.y - 60, 0x0d9488, 0xffffff);
        else if (sim.overvolt.includes(c.id)) this.addBadge('⚠ توتر زائد', c.x, c.y - 60, 0xd97706, 0xffffff);
      }
      if (c.t === 'diode') {
        if (res?.active) this.addBadge('موصل أمامياً ✓', c.x, c.y - 60, 0x16a34a, 0xffffff);
        else if ((res?.dv ?? 0) < -0.1) this.addBadge('مانع عكسياً ✕', c.x, c.y - 60, 0xd97706, 0xffffff);
      }
      if (c.t === 'relay' && res?.active) {
        this.addBadge('ملف مفعّل ✓', c.x, c.y - 88, 0x16a34a, 0xffffff);
      }
      if (c.t === 'transistor' && res?.active) {
        this.addBadge('ON ✓', c.x, c.y - 88, 0x16a34a, 0xffffff);
      }

      // اتجاه التيار الداخلي لكل عنصر عند الإغلاق فقط
      if (isClosed && c.t !== 'transistor' && c.t !== 'relay' && Math.abs(res?.i ?? 0) > 1e-4) {
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
        const len = Math.hypot(dx, dy) || 1;
        const sgn = Math.sign(res.i);
        const ux = (dx / len) * sgn;
        const uy = (dy / len) * sgn;
        const ax = upright ? c.x : c.x - uy * (c.t === 'battery' ? 28 : 22);
        const ay = upright ? c.y + (c.t === 'lamp' || c.t === 'bell' ? 40 : 45) : c.y + ux * (c.t === 'battery' ? 28 : 22);
        this.compArrows.push({
          id: c.id,
          x: ax,
          y: ay,
          ux,
          uy,
          speed: 0.4 + 1.1 * Math.min(1, Math.abs(res.i)),
        });
      }

      // القراءة الموحدة من readingOf (متطابقة تماماً مع المخطط والجدول وبحجم واضح بعد الملاءمة)
      const rd = readingOf(c, res);
      if (rd) {
        const vert = c.r % 180 !== 0;
        const tall = c.t === 'transistor' || c.t === 'relay';
        if (tall) {
          this.addLabel(rd, c.x, c.y - 68, { size: 10.5, fill: 0x0f172a, strokeColor: 0xf8fafc });
        } else if (c.t === 'ammeter' || c.t === 'voltmeter') {
          this.addLabel(rd, c.x, c.y - 43, { size: 10.5, fill: 0x0f172a, strokeColor: 0xf8fafc });
        } else if (c.t === 'lamp' || c.t === 'bell') {
          this.addLabel(rd, c.x, c.y - 40, { size: 10.5, fill: 0x0f172a, strokeColor: 0xf8fafc });
        } else if (vert) {
          this.addLabel(rd, c.x + 38, c.y, { size: 10.5, fill: 0x0f172a, ax: 0, strokeColor: 0xf8fafc });
        } else {
          this.addLabel(rd, c.x, c.y - 38, { size: 10.5, fill: 0x0f172a, strokeColor: 0xf8fafc });
        }
      }
    });

    this.animateNeedles(100);
    this.drawActiveEffects();
    this.updateLabelScale();
    this.updateCursor();
  }

  private drawUprightLeads(g: Graphics, c: Comp, p0: Pt, p1: Pt) {
    if (c.t === 'lamp' || c.t === 'bell') {
      const s0: Pt = c.t === 'bell' ? [c.x - 13, c.y + 23] : [c.x - 8, c.y + 18];
      const s1: Pt = c.t === 'bell' ? [c.x + 13, c.y + 23] : [c.x + 8, c.y + 23];
      g.moveTo(s0[0], s0[1]).lineTo(p0[0], p0[1]).stroke({ width: 5.5, color: 0x0f172a, cap: 'round' });
      g.moveTo(s0[0], s0[1]).lineTo(p0[0], p0[1]).stroke({ width: 3, color: 0xb45309, cap: 'round' });
      g.moveTo(s1[0], s1[1]).lineTo(p1[0], p1[1]).stroke({ width: 5.5, color: 0x0f172a, cap: 'round' });
      g.moveTo(s1[0], s1[1]).lineTo(p1[0], p1[1]).stroke({ width: 3, color: 0xb45309, cap: 'round' });
      [p0, p1].forEach((p) => g.circle(p[0], p[1], 4.2).fill(0xd97706).stroke({ width: 1.4, color: 0x0f172a }));
      return;
    }

    // أمبيرمتر / فولطمتر: .0 باللون الأحمر (+)، .1 باللون الأسود (COM)
    const s0: Pt = [c.x - 18, c.y + 29];
    const s1: Pt = [c.x + 18, c.y + 29];
    g.moveTo(s0[0], s0[1]).lineTo(p0[0], p0[1]).stroke({ width: 5.5, color: 0x0f172a, cap: 'round' });
    g.moveTo(s0[0], s0[1]).lineTo(p0[0], p0[1]).stroke({ width: 3, color: 0xdc2626, cap: 'round' });
    g.moveTo(s1[0], s1[1]).lineTo(p1[0], p1[1]).stroke({ width: 5.5, color: 0x0f172a, cap: 'round' });
    g.moveTo(s1[0], s1[1]).lineTo(p1[0], p1[1]).stroke({ width: 3, color: 0x334155, cap: 'round' });
    g.circle(p0[0], p0[1], 4.2).fill(0xdc2626).stroke({ width: 1.4, color: 0x0f172a });
    g.circle(p1[0], p1[1], 4.2).fill(0x1e293b).stroke({ width: 1.4, color: 0x0f172a });
  }

  private drawLampGlow(c: Comp, o: number, overvolt: boolean) {
    const gg = this.glowG;
    const gx = c.x, gy = c.y - 11;
    const boost = overvolt ? 1.35 : 1;
    gg.circle(gx, gy, (24 + o * 22) * boost).fill({ color: overvolt ? 0xf97316 : 0xfde047, alpha: Math.min(0.42, o * 0.35 * boost) });
    gg.circle(gx, gy, (15 + o * 10) * boost).fill({ color: 0xfef08a, alpha: Math.min(0.85, o * 0.78) });
    // خيط توهج متوهج داخل المصباح
    gg.moveTo(c.x - 5, c.y + 11)
      .lineTo(c.x - 5, c.y - 6)
      .lineTo(c.x, c.y - 2)
      .lineTo(c.x + 5, c.y - 6)
      .lineTo(c.x + 5, c.y + 11)
      .stroke({ width: 2.2, color: overvolt ? 0xffedd5 : 0xf59e0b, cap: 'round', join: 'round' });
  }

  private drawMeterDial(cx: number, cy: number, sym: string, range: number, isAmp: boolean) {
    const mg = this.wireG; // المكونات المينا الثابتة في خلفية الإبرة؛ تُرسم أسفل meterG أو على طبقة ثابتة
    // نرسم قوس التدريج في labelL/compL? أفضل رسمه في container ثابت داخل compL حتى يكون فوق خلفية المينا البيضاء وتحت الإبرة!
    void mg;
    const dialG = new Graphics();
    const px = cx, py = cy + 3, rad = 21;
    const a0 = (-135 * Math.PI) / 180;
    const a1 = (-45 * Math.PI) / 180;

    dialG.arc(px, py, rad, a0, a1).stroke({ width: 1.4, color: 0x475569 });
    for (let i = 0; i <= 10; i++) {
      const a = a0 + ((a1 - a0) * i) / 10;
      const major = i % 5 === 0;
      const rIn = major ? rad - 4.8 : rad - 2.6;
      dialG
        .moveTo(px + Math.cos(a) * rIn, py + Math.sin(a) * rIn)
        .lineTo(px + Math.cos(a) * rad, py + Math.sin(a) * rad)
        .stroke({ width: major ? 1.4 : 0.9, color: i === 0 ? 0x0f172a : 0x475569 });
    }
    this.compL.addChild(dialG);

    const rangeLabel = isAmp && range < 1 ? `${Math.round(range * 1000)}mA` : `${range}${sym}`;
    this.addLabel('0', cx - 21, cy - 3, { size: 6.5, fill: 0x475569, scalable: false });
    this.addLabel(rangeLabel, cx + 19, cy - 3, { size: 6.2, fill: 0x0f172a, scalable: false });
    this.addLabel(sym, cx, cy - 22, { size: 8, fill: isAmp ? 0x0f766e : 0x4f46e5, scalable: false });
  }

  private animateNeedles(deltaTime: number) {
    const g = this.meterG;
    g.clear();
    const alpha = Math.min(1, deltaTime * 0.22);

    this.meters.forEach((mt) => {
      const prev = this.needleDeg[mt.id] ?? -135;
      const cur = prev + (mt.targetDeg - prev) * alpha;
      this.needleDeg[mt.id] = Math.abs(mt.targetDeg - cur) < 0.05 ? mt.targetDeg : cur;

      const rad = (this.needleDeg[mt.id] * Math.PI) / 180;
      const px = mt.cx, py = mt.cy + 3;
      const tipX = px + Math.cos(rad) * 20;
      const tipY = py + Math.sin(rad) * 20;
      g.moveTo(px, py).lineTo(tipX, tipY).stroke({ width: 1.8, color: mt.reversed ? 0xdc2626 : 0xe11d48, cap: 'round' });
      g.circle(px, py, 2.8).fill(0x0f172a);
    });
  }

  private drawActiveEffects() {
    if (!this.activeAnims.length) return;
    const g = this.meterG;
    this.activeAnims.forEach((a) => {
      if (a.t === 'motor') {
        const sx = a.x + a.ux * 37;
        const sy = a.y + a.uy * 37;
        const ang = this.t * (0.14 + 0.16 * a.intensity);
        for (let k = 0; k < 3; k++) {
          const th = ang + (k * Math.PI * 2) / 3;
          g.moveTo(sx, sy).lineTo(sx + Math.cos(th) * 9, sy + Math.sin(th) * 9).stroke({ width: 2.2, color: 0x0d9488, cap: 'round' });
        }
        g.circle(sx, sy, 2.6).fill(0x0f172a);
      } else if (a.t === 'bell') {
        const pulse = (this.t * 0.05) % 1;
        const r1 = 23 + pulse * 10;
        const r2 = 23 + ((pulse + 0.5) % 1) * 10;
        g.beginPath().arc(a.x, a.y - 8, r1, -2.6, -0.55).stroke({ width: 2, color: 0xf59e0b, alpha: 1 - pulse });
        g.beginPath().arc(a.x, a.y - 8, r2, -2.6, -0.55).stroke({ width: 2, color: 0xf59e0b, alpha: 1 - ((pulse + 0.5) % 1) });
        const clapperX = a.x + 21 + Math.sin(this.t * 0.9) * 2.5;
        g.beginPath().circle(clapperX, a.y - 4, 3.2).fill(0xd97706).stroke({ width: 1.2, color: 0x0f172a });
      } else if (a.t === 'buzzer') {
        const pulse = (this.t * 0.06) % 1;
        g.beginPath().circle(a.x, a.y, 24 + pulse * 12).stroke({ width: 2.2, color: 0x14b8a6, alpha: (1 - pulse) * 0.85 });
      }
    });
  }

  private drawFlow() {
    const g = this.flowG;
    g.clear();
    if (this.store.sim.status !== 'closed') return;

    const dirSign = this.electronMode ? -1 : 1;
    const step = 42;

    // أسهم متحركة على الأسلاك
    this.flows.forEach(({ pts, f }) => {
      if (Math.abs(f) < 1e-4) return;
      const flowDir = Math.sign(f) * dirSign;
      const speed = 0.55 + 1.25 * Math.min(1, Math.abs(f));
      const off = (((this.t * speed * flowDir) % step) + step) % step;
      let acc = 0;

      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        const L = Math.hypot(x2 - x1, y2 - y1);
        if (L < 1) continue;
        const ux = ((x2 - x1) / L) * flowDir;
        const uy = ((y2 - y1) / L) * flowDir;
        const nx = -uy, ny = ux;

        for (let d = (((off - acc) % step) + step) % step; d < L; d += step) {
          const cx = x1 + ((x2 - x1) * d) / L;
          const cy = y1 + ((y2 - y1) * d) / L;
          this.drawArrowHead(g, cx, cy, ux, uy, nx, ny, 5.2, 3.6);
        }
        acc += L;
      }
    });

    // سهم قصير داخل/بجوار كل عنصر يوضح اتجاه التيار داخله (من − إلى + في المولد، ومن + إلى − في العناصر المستهلكة)
    this.compArrows.forEach((ca) => {
      const ux = ca.ux * dirSign;
      const uy = ca.uy * dirSign;
      const nx = -uy, ny = ux;
      const phase = ((this.t * ca.speed * 0.045) % 1 + 1) % 1;
      const span = 16;
      const offset = (phase - 0.5) * span;
      const x1 = ca.x - ux * 11, y1 = ca.y - uy * 11;
      const x2 = ca.x + ux * 11, y2 = ca.y + uy * 11;
      g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 2.2, color: 0x0f172a, alpha: 0.75, cap: 'round' });
      const cx = ca.x + ux * offset;
      const cy = ca.y + uy * offset;
      this.drawArrowHead(g, cx, cy, ux, uy, nx, ny, 5.8, 4.0);
    });
  }

  private drawArrowHead(
    g: Graphics,
    cx: number,
    cy: number,
    ux: number,
    uy: number,
    nx: number,
    ny: number,
    tip: number,
    halfW: number,
  ) {
    const pTip: Pt = [cx + ux * tip, cy + uy * tip];
    const pBack1: Pt = [cx - ux * (tip * 0.55) + nx * halfW, cy - uy * (tip * 0.55) + ny * halfW];
    const pBack2: Pt = [cx - ux * (tip * 0.55) - nx * halfW, cy - uy * (tip * 0.55) - ny * halfW];
    g.poly([pTip[0], pTip[1], pBack1[0], pBack1[1], pBack2[0], pBack2[1]])
      .fill(this.electronMode ? 0x38bdf8 : 0xfacc15)
      .stroke({ width: 1.2, color: 0x0f172a });
  }

  // ---------- التحريك والتكبير بالماوس ----------
  private updateCursor() {
    if (this.pan) {
      this.setCursor('grabbing');
      return;
    }
    this.setCursor(this.vp.vb[2] < WW - 1 ? 'grab' : 'default');
  }

  private setCursor(c: string) {
    this.app.stage.cursor = c;
    if (this.app.canvas) this.app.canvas.style.cursor = c;
  }

  private onStageDown = (e: FederatedPointerEvent) => {
    if (this.pinch?.isPinching) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    if (e.button === 1 || this.vp.vb[2] < WW - 1) {
      this.userNavigated = true;
      this.pan = { cx: e.global.x, cy: e.global.y, vb: [...this.vp.vb] as [number, number, number] };
      this.updateCursor();
    }
  };

  private onMove = (e: FederatedPointerEvent) => {
    if (this.pinch?.isPinching || !this.pan) return;
    const s = this.vp.scale;
    this.vp.setVB(
      this.pan.vb[0] - (e.global.x - this.pan.cx) / s,
      this.pan.vb[1] - (e.global.y - this.pan.cy) / s,
      this.pan.vb[2],
    );
  };

  private onUp = () => {
    if (!this.pan) return;
    this.pan = null;
    this.updateCursor();
  };

  private onWheel = (e: FederatedWheelEvent) => {
    this.userNavigated = true;
    this.vp.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, this.vp.toWorld(e.global));
  };
}
