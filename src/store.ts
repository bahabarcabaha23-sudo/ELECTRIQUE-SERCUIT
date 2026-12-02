import { simulate } from './engine/simulator';
import { bbox, JT, keyOf, mapOf, polyDist, rotatePtAround, snapTarget, snapX, snapY, termPos, wirePts } from './engine/geometry';
import { DEFAULTS } from './engine/types';
import type { Comp, CompType, End, Pt, SimResult, ToolMode, Wire } from './engine/types';

export type Where = 'none' | 'db' | 'file';
export interface ProjectInfo { id: number | null; name: string; folder: string; where: Where }
export interface StorePolicy {
  allowedTypes?: readonly CompType[];
  maxCounts?: Partial<Record<CompType, number>>;
  maxWires?: number;
  onReject?: (message: string) => void;
}
const fresh = (): ProjectInfo => ({ id: null, name: 'مشروع جديد', folder: '', where: 'none' });

const clampPt = (p: Pt): Pt => [
  Math.max(50, Math.min(1050, Math.round(p[0] * 2) / 2)),
  Math.max(50, Math.min(610, Math.round(p[1] * 2) / 2)),
];

/** حالة المشروع (مستقلة عن React وPixi): العناصر والأسلاك والتحديد والتراجع */
export class CircuitStore {
  comps: Comp[] = [];
  wires: Wire[] = [];
  sel = { comp: null as string | null, wire: null as number | null, all: false };
  tool: ToolMode = 'select';
  sim: SimResult = simulate([], []);
  version = 0;
  /** المشروع الحالي في قاعدة SQLite (id = null: لم يُحفظ بعد) */
  project: ProjectInfo = fresh();
  policy: StorePolicy | null = null;
  hintIds: string[] = [];
  private hintTimer: ReturnType<typeof setTimeout> | null = null;
  private saved = JSON.stringify([[], []]);
  private hist: string[] = [];
  private subs = new Set<() => void>();
  private n = 0;

  isDirty = () => JSON.stringify([this.comps, this.wires]) !== this.saved;
  canUndo = () => this.hist.length > 0;
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getVersion = () => this.version;

  setProject(id: number | null, name: string, folder = '', where: Where = 'none') {
    this.project = { id, name, folder, where };
    this.saved = JSON.stringify([this.comps, this.wires]);
    this.version++;
    this.subs.forEach((f) => f());
  }

  emit() {
    if (this.sel.all && !this.comps.length && !this.wires.length) this.sel.all = false;
    this.sim = simulate(this.comps, this.wires);
    this.version++;
    this.subs.forEach((f) => f());
  }

  setTool(tool: ToolMode) {
    if (this.tool === tool) return;
    this.tool = tool;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setPolicy(policy: StorePolicy | null) {
    this.policy = policy;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setHintHighlight(ids: string[], durationMs = 2000) {
    if (this.hintTimer) clearTimeout(this.hintTimer);
    this.hintIds = [...ids];
    this.version++;
    this.subs.forEach((f) => f());
    if (ids.length > 0 && durationMs > 0) {
      this.hintTimer = setTimeout(() => {
        this.hintIds = [];
        this.hintTimer = null;
        this.version++;
        this.subs.forEach((f) => f());
      }, durationMs);
    }
  }

  resetHistory() {
    this.hist = [];
    this.version++;
    this.subs.forEach((f) => f());
  }

  snap() {
    this.hist.push(JSON.stringify([this.comps, this.wires]));
    if (this.hist.length > 50) this.hist.shift();
  }

  undo() {
    const h = this.hist.pop();
    if (!h) return false;
    [this.comps, this.wires] = JSON.parse(h);
    this.n = Math.max(this.n, ...this.comps.map((c) => Number(c.id.replace(/\D/g, '')) || 0));
    this.select(null, null);
    return true;
  }

  select(comp: string | null, wire: number | null) {
    this.sel = { comp, wire, all: false };
    this.emit();
  }

  selectAll() {
    if (!this.comps.length && !this.wires.length) return false;
    this.sel = { comp: null, wire: null, all: true };
    this.emit();
    return true;
  }

  addComp(t: CompType, p: Pt): boolean {
    if (this.policy?.allowedTypes && !this.policy.allowedTypes.includes(t)) {
      this.policy.onReject?.('هذا العنصر غير متاح في هذا التمرين');
      return false;
    }
    const max = this.policy?.maxCounts?.[t];
    if (max !== undefined && this.comps.filter((c) => c.t === t).length >= max) {
      this.policy?.onReject?.('بلغت الحد الأقصى المسموح به لهذا العنصر في هذا التمرين');
      return false;
    }
    this.snap();
    const c: Comp = { id: `c${++this.n}`, t, x: snapX(p[0]), y: snapY(p[1]), r: 0, ...DEFAULTS[t] };
    this.comps.push(c);
    this.tool = 'select';
    this.select(c.id, null);
    return true;
  }

  addWire(p: Pt, kind: 'straight' | 'L' = 'straight'): boolean {
    if (this.policy?.maxWires !== undefined && this.wires.length >= this.policy.maxWires) {
      this.policy.onReject?.('بلغت الحد الأقصى للأسلاك في هذا التمرين');
      return false;
    }
    this.snap();
    const m = mapOf(this.comps), x = snapX(p[0]), y = snapY(p[1]);
    const pa: Pt = [Math.max(50, x - 50), y], pb: Pt = kind === 'L' ? [x, Math.min(610, y + 50)] : [Math.min(1050, x + 50), y];
    const ta = snapTarget(this.comps, this.wires, m, pa, 35), tb = snapTarget(this.comps, this.wires, m, pb, 35);
    const a = ta ?? pa;
    const b = tb && keyOf(a) !== keyOf(tb) ? tb : pb;
    this.ensureJunction(a);
    this.ensureJunction(b);
    const w: Wire = { a, b };
    if (kind === 'L') w.corner = 'hv';
    this.wires.push(w);
    this.select(null, this.wires.length - 1);
    return true;
  }

  /** ربط سلك مستقيم بين نقطتين (مع إنشاء عقدة توصيل حقيقية إذا وقع الطرف على جسم سلك قائم) */
  connectWire(a: End, b: End): boolean {
    if (this.policy?.maxWires !== undefined && this.wires.length >= this.policy.maxWires) {
      this.policy.onReject?.('بلغت الحد الأقصى للأسلاك في هذا التمرين');
      return false;
    }
    const ka = keyOf(a), kb = keyOf(b);
    if (ka === kb) return false;
    const dup = this.wires.some((w) => (keyOf(w.a) === ka && keyOf(w.b) === kb) || (keyOf(w.a) === kb && keyOf(w.b) === ka));
    if (dup) return false;
    this.snap();
    this.ensureJunction(a);
    this.ensureJunction(b);
    this.wires.push({ a: Array.isArray(a) ? [a[0], a[1]] : a, b: Array.isArray(b) ? [b[0], b[1]] : b });
    this.select(null, this.wires.length - 1);
    return true;
  }

  /** تقسيم سلك قائم عند نقطة تقع على جسمه لتشكيل عقدة توصيل مشتركة */
  private ensureJunction(e: End) {
    if (!Array.isArray(e)) return;
    const m = mapOf(this.comps), k = keyOf(e);
    const idx = this.wires.findIndex((w) => {
      if (keyOf(w.a) === k || keyOf(w.b) === k) return false;
      return polyDist(e, wirePts(m, w)) <= JT;
    });
    if (idx === -1) return;
    const w = this.wires[idx];
    const pt: Pt = [e[0], e[1]];
    this.wires.splice(
      idx,
      1,
      { a: w.a, b: [pt[0], pt[1]], ...(w.corner ? { corner: w.corner } : {}) },
      { a: [pt[0], pt[1]], b: w.b, ...(w.corner ? { corner: w.corner } : {}) },
    );
  }

  setProp(id: string, key: 'V' | 'R' | 'L', v: number) {
    const c = this.comps.find((c) => c.id === id);
    if (c) { this.snap(); c[key] = v; this.emit(); }
  }

  toggleSwitch(id: string) {
    const c = this.comps.find((c) => c.id === id);
    if (c) { this.snap(); c.on = !c.on; this.emit(); }
  }

  rotate(deg = 90) {
    if (this.sel.all) {
      const m = mapOf(this.comps), b = bbox(this.comps, this.wires, m);
      if (!b) return;
      const center: Pt = [snapX((b.x1 + b.x2) / 2), snapY((b.y1 + b.y2) / 2)];
      this.snap();
      this.comps.forEach((c) => {
        const [nx, ny] = rotatePtAround([c.x, c.y], center, deg);
        c.x = snapX(nx);
        c.y = snapY(ny);
        c.r = (((c.r + deg) % 360) + 360) % 360;
      });
      this.wires.forEach((w) => {
        if (Array.isArray(w.a)) w.a = clampPt(rotatePtAround(w.a, center, deg));
        if (Array.isArray(w.b)) w.b = clampPt(rotatePtAround(w.b, center, deg));
        if (w.corner) w.corner = w.corner === 'hv' ? 'vh' : 'hv';
      });
      this.emit();
      return;
    }
    const c = this.comps.find((c) => c.id === this.sel.comp);
    if (c) {
      this.snap();
      c.r = (((c.r + deg) % 360) + 360) % 360;
      this.emit();
      return;
    }
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (!w) return;
    const m = mapOf(this.comps), pa = termPos(m, w.a), pb = termPos(m, w.b);
    if (w.corner) {
      if (Array.isArray(w.a) && Array.isArray(w.b)) {
        this.rotateL(w, pa, pb);
      } else {
        this.snap();
        if (w.corner === 'hv') w.corner = 'vh';
        else delete w.corner;
        this.emit();
      }
      return;
    }
    if (typeof w.a === 'string' && typeof w.b === 'string') {
      this.snap();
      w.corner = 'hv';
      this.emit();
      return;
    }
    this.snap();
    if (typeof w.a === 'string' && Array.isArray(w.b)) {
      w.b = clampPt(rotatePtAround(pb, pa, deg));
    } else if (Array.isArray(w.a) && typeof w.b === 'string') {
      w.a = clampPt(rotatePtAround(pa, pb, deg));
    } else {
      const cx = snapX((pa[0] + pb[0]) / 2), cy = snapY((pa[1] + pb[1]) / 2);
      w.a = clampPt(rotatePtAround(pa, [cx, cy], deg));
      w.b = clampPt(rotatePtAround(pb, [cx, cy], deg));
    }
    this.emit();
  }

  /** تدوير سلك الزاوية القائمة 90° حول رأس الزاوية */
  private rotateL(w: Wire, pa: Pt, pb: Pt) {
    const c: Pt = w.corner === 'hv' ? [pb[0], pa[1]] : [pa[0], pb[1]];
    const rt = (q: Pt): Pt => [c[0] - (q[1] - c[1]), c[1] + (q[0] - c[0])];
    const a = rt(pa), b = rt(pb);
    const dx = Math.max(50 - Math.min(a[0], b[0]), 0) + Math.min(1050 - Math.max(a[0], b[0]), 0);
    const dy = Math.max(50 - Math.min(a[1], b[1]), 0) + Math.min(610 - Math.max(a[1], b[1]), 0);
    this.snap();
    w.a = [a[0] + dx, a[1] + dy];
    w.b = [b[0] + dx, b[1] + dy];
    w.corner = w.corner === 'hv' ? 'vh' : 'hv';
    this.emit();
  }

  /** عكس جهة الزاوية (أفقي أولاً ↔ عمودي أولاً) */
  flipCorner() {
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (w?.corner) { this.snap(); w.corner = w.corner === 'hv' ? 'vh' : 'hv'; this.emit(); }
  }

  /** تحويل السلك المحدد بين مستقيم وزاوية قائمة */
  toggleCorner() {
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (w) { this.snap(); if (w.corner) delete w.corner; else w.corner = 'hv'; this.emit(); }
  }

  removeSelected() {
    if (this.sel.all) {
      if (!this.comps.length && !this.wires.length) return;
      this.snap();
      this.comps = [];
      this.wires = [];
      this.select(null, null);
      return;
    }
    if (this.sel.comp) {
      const id = this.sel.comp;
      if (!this.comps.some((c) => c.id === id)) return;
      this.snap();
      this.comps = this.comps.filter((c) => c.id !== id);
      this.wires = this.wires.filter((w) => ![w.a, w.b].some((e) => typeof e === 'string' && e.split('.')[0] === id));
      this.select(null, null);
      return;
    }
    if (this.sel.wire !== null && this.wires[this.sel.wire]) {
      this.snap();
      this.wires.splice(this.sel.wire, 1);
      this.select(null, null);
    }
  }

  clear() {
    if (this.comps.length || this.wires.length) this.snap();
    this.comps = [];
    this.wires = [];
    this.project = fresh();
    this.saved = JSON.stringify([[], []]);
    this.tool = 'select';
    this.select(null, null);
  }

  load(comps: Comp[], wires: Wire[], p: Partial<ProjectInfo> = {}) {
    this.snap();
    this.comps = comps;
    this.wires = wires;
    this.project = { ...fresh(), ...p };
    this.saved = JSON.stringify([comps, wires]);
    this.n = Math.max(0, ...comps.map((c) => Number(c.id.replace(/\D/g, '')) || 0));
    this.tool = 'select';
    this.select(null, null);
  }

  bounds() { return bbox(this.comps, this.wires, mapOf(this.comps)); }
}

export const store = new CircuitStore();
