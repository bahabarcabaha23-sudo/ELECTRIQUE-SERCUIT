import { simulate } from './engine/simulator';
import { bbox, keyOf, mapOf, snapTarget, snapX, snapY, termPos } from './engine/geometry';
import { DEFAULTS } from './engine/types';
import type { Comp, CompType, Pt, SimResult, Wire } from './engine/types';
export type Where = 'none' | 'db' | 'file';
export interface ProjectInfo { id: number | null; name: string; folder: string; where: Where }
const fresh = (): ProjectInfo => ({ id: null, name: 'مشروع جديد', folder: '', where: 'none' });

/** حالة المشروع (مستقلة عن React وPixi): العناصر والأسلاك والتحديد والتراجع */
export class CircuitStore {
  comps: Comp[] = []; wires: Wire[] = [];
  sel = { comp: null as string | null, wire: null as number | null, all: false };
  sim: SimResult = simulate([], []);
  version = 0;
  /** المشروع الحالي في قاعدة SQLite (id = null: لم يُحفظ بعد) */
  project: ProjectInfo = fresh();
  private saved = JSON.stringify([[], []]);
  isDirty = () => JSON.stringify([this.comps, this.wires]) !== this.saved;
  setProject(id: number | null, name: string, folder = '', where: Where = 'none') { this.project = { id, name, folder, where }; this.saved = JSON.stringify([this.comps, this.wires]); this.version++; this.subs.forEach((f) => f()); }
  private hist: string[] = []; private subs = new Set<() => void>(); private n = 0;
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getVersion = () => this.version;
  emit() {
    if (this.sel.all && !this.comps.length && !this.wires.length) this.sel.all = false;
    this.sim = simulate(this.comps, this.wires); this.version++; this.subs.forEach((f) => f());
  }
  snap() { this.hist.push(JSON.stringify([this.comps, this.wires])); if (this.hist.length > 50) this.hist.shift(); }
  undo() { const h = this.hist.pop(); if (!h) return; [this.comps, this.wires] = JSON.parse(h); this.select(null, null); }
  select(comp: string | null, wire: number | null) { this.sel = { comp, wire, all: false }; this.emit(); }
  selectAll() { if (!this.comps.length && !this.wires.length) return false; this.sel = { comp: null, wire: null, all: true }; this.emit(); return true; }
  addComp(t: CompType, p: Pt) {
    this.snap();
    const c: Comp = { id: `c${++this.n}`, t, x: snapX(p[0]), y: snapY(p[1]), r: 0, ...DEFAULTS[t] };
    this.comps.push(c); this.select(c.id, null);
  }
  addWire(p: Pt, kind: 'straight' | 'L' = 'straight') {
    this.snap();
    const m = mapOf(this.comps), x = snapX(p[0]), y = snapY(p[1]);
    const pa: Pt = [Math.max(50, x - 50), y], pb: Pt = kind === 'L' ? [x, Math.min(610, y + 50)] : [Math.min(1050, x + 50), y];
    const ta = snapTarget(this.comps, this.wires, m, pa, 35), tb = snapTarget(this.comps, this.wires, m, pb, 35);
    const w: Wire = { a: ta ?? pa, b: tb && !(ta && keyOf(ta) === keyOf(tb)) ? tb : pb };
    if (kind === 'L') w.corner = 'hv';
    this.wires.push(w);
    this.select(null, this.wires.length - 1);
  }
  setProp(id: string, key: 'V' | 'R', v: number) { const c = this.comps.find((c) => c.id === id); if (c) { this.snap(); c[key] = v; this.emit(); } }
  toggleSwitch(id: string) { const c = this.comps.find((c) => c.id === id); if (c) { this.snap(); c.on = !c.on; this.emit(); } }
  rotate(deg = 90) {
    const c = this.comps.find((c) => c.id === this.sel.comp);
    if (c) { this.snap(); c.r = (((c.r + deg) % 360) + 360) % 360; this.emit(); return; }
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (!w) return;
    const m = mapOf(this.comps), pa = termPos(m, w.a), pb = termPos(m, w.b);
    if (w.corner) { if (Array.isArray(w.a) && Array.isArray(w.b)) this.rotateL(w, pa, pb); return; }
    if (typeof w.a === 'string' && typeof w.b === 'string') return;
    const cx = snapX((pa[0] + pb[0]) / 2), cy = snapY((pa[1] + pb[1]) / 2);
    this.snap();
    if (Math.abs(pa[0] - pb[0]) >= Math.abs(pa[1] - pb[1])) { w.a = [cx, snapY(cy - 50)]; w.b = [cx, snapY(cy + 50)]; }
    else { w.a = [snapX(cx - 50), cy]; w.b = [snapX(cx + 50), cy]; }
    this.emit();
  }
  /** تدوير سلك الزاوية القائمة 90° حول رأس الزاوية */
  private rotateL(w: Wire, pa: Pt, pb: Pt) {
    const c: Pt = w.corner === 'hv' ? [pb[0], pa[1]] : [pa[0], pb[1]];
    const rt = (q: Pt): Pt => [c[0] - (q[1] - c[1]), c[1] + (q[0] - c[0])];
    const a = rt(pa), b = rt(pb);
    const dx = Math.max(50 - Math.min(a[0], b[0]), 0) + Math.min(1050 - Math.max(a[0], b[0]), 0);
    const dy = Math.max(50 - Math.min(a[1], b[1]), 0) + Math.min(610 - Math.max(a[1], b[1]), 0);
    this.snap(); w.a = [a[0] + dx, a[1] + dy]; w.b = [b[0] + dx, b[1] + dy]; w.corner = w.corner === 'hv' ? 'vh' : 'hv'; this.emit();
  }
  /** عكس جهة الزاوية (أفقي أولاً ↔ عمودي أولاً) */
  flipCorner() { const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire]; if (w?.corner) { this.snap(); w.corner = w.corner === 'hv' ? 'vh' : 'hv'; this.emit(); } }
  /** تحويل السلك المحدد بين مستقيم وزاوية قائمة */
  toggleCorner() { const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire]; if (w) { this.snap(); if (w.corner) delete w.corner; else w.corner = 'hv'; this.emit(); } }
  removeSelected() {
    this.snap();
    if (this.sel.all) { this.comps = []; this.wires = []; }
    else if (this.sel.comp) {
      const id = this.sel.comp;
      this.comps = this.comps.filter((c) => c.id !== id);
      this.wires = this.wires.filter((w) => ![w.a, w.b].some((e) => typeof e === 'string' && e.split('.')[0] === id));
    } else if (this.sel.wire !== null) this.wires.splice(this.sel.wire, 1);
    this.select(null, null);
  }
  clear() { this.snap(); this.comps = []; this.wires = []; this.project = fresh(); this.saved = JSON.stringify([[], []]); this.select(null, null); }
  load(comps: Comp[], wires: Wire[], p: Partial<ProjectInfo> = {}) {
    this.snap(); this.comps = comps; this.wires = wires;
    this.project = { ...fresh(), ...p }; this.saved = JSON.stringify([comps, wires]);
    this.n = Math.max(0, ...comps.map((c) => Number(c.id.replace(/\D/g, '')) || 0));
    this.select(null, null);
  }
  bounds() { return bbox(this.comps, this.wires, mapOf(this.comps)); }
}
export const store = new CircuitStore();
