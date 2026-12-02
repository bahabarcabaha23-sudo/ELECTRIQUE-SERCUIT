import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent } from 'pixi.js';
import type { CircuitStore } from '../store';
import type { Comp, Pt, Wire } from '../engine/types';
import { bbox, keyOf, mapOf, nearestTerminal, polyDist, snapTarget, snapX, snapY, termPos, wirePts } from '../engine/geometry';
import { wireFlows } from '../engine/flow';
import { fI, fR, fV } from '../engine/format';
import { SYMBOLS, symbolKey, symbolUrl } from './symbols';

const WW = 1100, WH = 660;
type Drag = { k: 'wend' | 'wire' | 'move' | 'multi' | 'pan'; [key: string]: any };
type Hit = { k: 'rot' } | { k: 'wend'; i: number; side: 'a' | 'b' } | { k: 'term'; key: string } | { k: 'comp'; id: string } | { k: 'wire'; i: number };

/** محرك الرسم والتفاعل (PixiJS): الرسم، السحب، الالتصاق، التكبير والتحريك */
export class Board {
  readonly app = new Application();
  onZoom?: (pct: number) => void;
  private world = new Container(); private gridG = new Graphics(); private wireG = new Graphics(); private flowG = new Graphics();
  private compL = new Container(); private overG = new Graphics(); private labelL = new Container();
  private tex: Record<string, Texture> = {}; private vb: [number, number, number] = [0, 0, WW];
  private D: Drag | null = null; private flows: { pts: Pt[]; f: number }[] = []; private t = 0; private unsub?: () => void;
  constructor(private store: CircuitStore) {}

  async init(host: HTMLElement) {
    await this.app.init({ resizeTo: host, background: 0xeef2fb, antialias: true, resolution: window.devicePixelRatio || 1, autoDensity: true });
    host.appendChild(this.app.canvas);
    await Promise.all(Object.keys(SYMBOLS).map(async (k) => { const img = new Image(); img.src = symbolUrl(k); await img.decode(); this.tex[k] = Texture.from(img); }));
    this.gridG.rect(0, 0, WW, WH).fill(0xfafbff).stroke({ width: 1, color: 0xdde4f2 });
    for (let x = 25; x < WW; x += 25) for (let y = 25; y < WH; y += 25) this.gridG.circle(x, y, 1.2);
    this.gridG.fill(0xcbd5e1);
    this.world.addChild(this.gridG, this.wireG, this.flowG, this.compL, this.overG, this.labelL);
    const st = this.app.stage; st.addChild(this.world);
    st.eventMode = 'static'; st.hitArea = this.app.screen;
    st.on('pointerdown', this.onDown); st.on('globalpointermove', this.onMove);
    st.on('pointerup', this.onUp); st.on('pointerupoutside', this.onUp); st.on('wheel', this.onWheel);
    this.app.canvas.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    this.app.renderer.on('resize', () => this.applyView());
    this.app.ticker.add((tk) => { this.t += tk.deltaTime; this.drawFlow(); });
    this.unsub = this.store.subscribe(() => this.redraw());
    this.applyView(); this.redraw();
  }
  destroy() { this.unsub?.(); this.app.destroy(true, { children: true }); }

  // ---------- العرض والتكبير ----------
  private applyView() {
    const [x, y, w] = this.vb, h = (w * WH) / WW, W = this.app.screen.width, H = this.app.screen.height, s = Math.min(W / w, H / h);
    this.world.scale.set(s); this.world.position.set(-x * s + (W - w * s) / 2, -y * s + (H - h * s) / 2);
    this.onZoom?.(Math.round((WW / w) * 100));
  }
  private setVB(x: number, y: number, w: number) {
    w = Math.max(275, Math.min(WW, w)); const h = (w * WH) / WW;
    this.vb = [Math.max(0, Math.min(WW - w, x)), Math.max(0, Math.min(WH - h, y)), w]; this.applyView();
  }
  zoomAt(f: number, c: Pt) { const w = Math.max(275, Math.min(WW, this.vb[2] / f)), k = w / this.vb[2]; this.setVB(c[0] - (c[0] - this.vb[0]) * k, c[1] - (c[1] - this.vb[1]) * k, w); }
  zoomCenter(f: number) { this.zoomAt(f, [this.vb[0] + this.vb[2] / 2, this.vb[1] + ((this.vb[2] * WH) / WW) / 2]); }
  resetView() { this.setVB(0, 0, WW); }
  /** تكبير العرض على الدارة كاملة */
  fit(): boolean {
    const b = bbox(this.store.comps, this.store.wires, mapOf(this.store.comps)); if (!b) return false;
    const w = Math.max(b.x2 - b.x1, ((b.y2 - b.y1) * WW) / WH, 275);
    this.setVB((b.x1 + b.x2) / 2 - w / 2, (b.y1 + b.y2) / 2 - (w * WH) / WW / 2, w); return true;
  }
  private toWorld(g: { x: number; y: number }): Pt { const l = this.world.toLocal(g); return [l.x, l.y]; }
  clientToWorld(cx: number, cy: number): Pt { const r = this.app.canvas.getBoundingClientRect(); return this.toWorld({ x: cx - r.left, y: cy - r.top }); }

  // ---------- الرسم ----------
  private path(g: Graphics, pts: Pt[]) { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  private dashRect(g: Graphics, x: number, y: number, w: number, h: number) {
    const seg = (x1: number, y1: number, x2: number, y2: number) => { const L = Math.hypot(x2 - x1, y2 - y1);
      for (let d = 0; d < L; d += 10) { const e = Math.min(d + 6, L); g.moveTo(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L).lineTo(x1 + ((x2 - x1) * e) / L, y1 + ((y2 - y1) * e) / L); } };
    seg(x, y, x + w, y); seg(x + w, y, x + w, y + h); seg(x + w, y + h, x, y + h); seg(x, y + h, x, y); g.stroke({ width: 2, color: 0x4f46e5 });
  }
  private label(text: string, x: number, y: number, size = 13.5, fill = 0x101a33, ax = 0.5) {
    const t = new Text({ text, style: { fontFamily: 'Tajawal, Tahoma, sans-serif', fontSize: size, fontWeight: '800', fill, stroke: { color: 0xfafbff, width: 4 } } });
    t.anchor.set(ax, 0.5); t.position.set(x, y); this.labelL.addChild(t);
  }
  redraw() {
    const { comps, wires, sel, sim } = this.store, m = mapOf(comps), g = this.wireG, ov = this.overG;
    g.clear(); ov.clear();
    wires.forEach((w, i) => { const on = sel.wire === i || sel.all; this.path(g, wirePts(m, w)); g.stroke({ width: on ? 5 : 4, color: on ? 0x4f46e5 : 0x334155, cap: 'round', join: 'round' }); });
    const fl = wireFlows(comps, wires, sim); this.flows = wires.map((w, i) => ({ pts: wirePts(m, w), f: fl[i] }));
    this.compL.removeChildren().forEach((c) => c.destroy()); this.labelL.removeChildren().forEach((c) => c.destroy());
    comps.forEach((c) => {
      const res = sim.results[c.id], vert = c.r % 180 !== 0, box = new Container(); box.position.set(c.x, c.y);
      const o = c.t === 'lamp' ? res?.o ?? 0 : 0;
      if (o > 0) { const gl = new Graphics(); gl.circle(0, 0, 38 + o * 14).fill({ color: 0xfde047, alpha: Math.min(1, o * 1.15) * 0.5 }); gl.circle(0, 0, 20).fill({ color: 0xfde047, alpha: o }); box.addChild(gl); }
      const sp = new Sprite(this.tex[symbolKey(c.t, !!c.on)]); sp.anchor.set(0.5); sp.scale.set(0.5); sp.rotation = (c.r * Math.PI) / 180; box.addChild(sp); this.compL.addChild(box);
      if (sel.all || sel.comp === c.id) this.dashRect(ov, c.x - (vert ? 36 : 58), c.y - (vert ? 58 : 36), vert ? 72 : 116, vert ? 116 : 72);
      [0, 1].forEach((j) => { const q = termPos(m, `${c.id}.${j}`); ov.circle(q[0], q[1], 6).fill(c.t === 'battery' ? (j ? 0xe11d48 : 0x2563eb) : 0x4f46e5).stroke({ width: 2.5, color: 0xffffff }); });
      if (!sel.all && sel.comp === c.id) this.rotBtn(ov, c);
      if (c.t === 'battery') { const q1 = termPos(m, `${c.id}.1`), q0 = termPos(m, `${c.id}.0`); const dx = (q1[0] - c.x) * 0.32, dy = (q1[1] - c.y) * 0.32 - 16; this.label('+', q1[0] + dx, q1[1] + dy * 0.9 + 6, 17, 0x64748b); this.label('−', q0[0] - dx, q0[1] + dy * 0.9 + 6, 17, 0x64748b); }
      const rd = this.reading(c); if (rd) vert ? this.label(rd, c.x + 34, c.y + 4, 13.5, 0x101a33, 0) : this.label(rd, c.x, c.y - 34);
    });
    wires.forEach((w, i) => (['a', 'b'] as const).forEach((s) => { const e = w[s]; if (Array.isArray(e)) ov.circle(e[0], e[1], 7).fill(sim.joined[`${i}:${s}`] ? 0x16a34a : 0xf59e0b).stroke({ width: 2.5, color: 0xffffff }); }));
    if (sel.all) { const b = bbox(comps, wires, m); if (b) this.dashRect(ov, b.x1 - 8, b.y1 - 8, b.x2 - b.x1 + 16, b.y2 - b.y1 + 16); }
    const D = this.D;
    if (D && (D.k === 'wire' || D.k === 'wend')) {
      const w = D.k === 'wire' ? { a: D.f, b: D.p } : { a: D.side === 'a' ? wires[D.i].b : wires[D.i].a, b: D.p };
      this.path(ov, wirePts(m, w as Wire)); ov.stroke({ width: 4, color: 0x4f46e5, alpha: 0.6 });
    }
    if (!comps.length && !wires.length) this.label('لوحة العمل فارغة وجاهزة للتركيب — اسحب العناصر من القائمة', WW / 2, WH / 2, 19, 0x64748b);
  }
  private reading(c: Comp): string {
    const r = this.store.sim.results[c.id]; if (!r) return '';
    switch (c.t) {
      case 'battery': return `${c.V} V | ${fI(r.i)}`; case 'lamp': return `${fV(r.dv)} | ${fI(r.i)} | ${fR(c)}`;
      case 'resistor': return `${c.R} Ω | ${fV(r.dv)} | ${fI(r.i)}`; case 'ammeter': return fI(r.i); case 'voltmeter': return fV(r.dv); default: return '';
    }
  }
  private drawFlow() {
    const g = this.flowG; g.clear();
    this.flows.forEach(({ pts, f }) => {
      if (Math.abs(f) < 1e-4) return;
      const off = (((this.t * (0.4 + 1.2 * Math.min(1, Math.abs(f))) * Math.sign(f)) % 16) + 16) % 16; let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1); if (!L) continue;
        for (let d = (((off - acc) % 16) + 16) % 16; d < L; d += 16) g.circle(x1 + ((x2 - x1) * d) / L, y1 + ((y2 - y1) * d) / L, 3);
        acc += L;
      }
    });
    g.fill(0xf59e0b);
  }

  // ---------- التفاعل ----------
  private hit(p: Pt): Hit | null {
    const { comps, wires } = this.store, m = mapOf(comps);
    const sc = this.store.sel.all ? undefined : comps.find((c) => c.id === this.store.sel.comp);
    if (sc) { const q = this.rotPos(sc); if (Math.hypot(p[0] - q[0], p[1] - q[1]) <= 14) return { k: 'rot' }; }
    for (let i = wires.length - 1; i >= 0; i--) for (const side of ['b', 'a'] as const) { const e = wires[i][side]; if (Array.isArray(e) && Math.hypot(e[0] - p[0], e[1] - p[1]) <= 15) return { k: 'wend', i, side }; }
    const key = nearestTerminal(comps, m, p, 14); if (key) return { k: 'term', key };
    for (let i = comps.length - 1; i >= 0; i--) { const c = comps[i], v = c.r % 180 !== 0; if (Math.abs(p[0] - c.x) <= (v ? 30 : 52) && Math.abs(p[1] - c.y) <= (v ? 52 : 30)) return { k: 'comp', id: c.id }; }
    for (let i = wires.length - 1; i >= 0; i--) if (polyDist(p, wirePts(m, wires[i])) <= 9) return { k: 'wire', i };
    return null;
  }
  private multi(p: Pt, cs: Comp[], ws: Wire[]): Drag | null {
    const es: { w: Wire; s: 'a' | 'b' }[] = []; ws.forEach((w) => (['a', 'b'] as const).forEach((s) => { if (Array.isArray(w[s])) es.push({ w, s }); }));
    const base = cs.map((c) => [c.x, c.y]).concat(es.map((e) => e.w[e.s] as Pt)); if (!base.length) return null;
    const xs = base.map((a) => a[0]), ys = base.map((a) => a[1]);
    return { k: 'multi', p0: p, mv: false, cs: cs.map((c) => [c, c.x, c.y]), es: es.map((e) => [e.w, e.s, (e.w[e.s] as Pt)[0], (e.w[e.s] as Pt)[1]]),
      lx: 50 - Math.min(...xs), hx: 1050 - Math.max(...xs), ly: 50 - Math.min(...ys), hy: 610 - Math.max(...ys) };
  }
  /** زر التدوير داخل إطار العنصر المحدد (في الزاوية الحرة) */
  private rotPos(c: Comp): Pt { const v = c.r % 180 !== 0; return [c.x + (v ? 26 : 44), c.y + (v ? 44 : 26)]; }
  private rotBtn(g: Graphics, c: Comp) {
    const [bx, by] = this.rotPos(c), r = 5.5, a = 1.2, tx = bx + r * Math.cos(a), ty = by + r * Math.sin(a);
    const n = [Math.cos(a), Math.sin(a)], tg = [-Math.sin(a), Math.cos(a)];
    g.circle(bx, by, 12).fill(0x4f46e5).stroke({ width: 2, color: 0xffffff });
    g.arc(bx, by, r, -2.4, a).stroke({ width: 2, color: 0xffffff, cap: 'round' });
    g.poly([tx + tg[0] * 4, ty + tg[1] * 4, tx + n[0] * 3.5, ty + n[1] * 3.5, tx - n[0] * 3.5, ty - n[1] * 3.5]).fill(0xffffff);
  }
  /** شكل المؤشر: يد مفتوحة فوق العنصر، قبضة أثناء النقل، تقاطع عند التوصيل، إصبع للأزرار */
  private setCursor(c: string) { this.app.stage.cursor = c; this.app.canvas.style.cursor = c; }
  private hoverCursor(p: Pt) {
    const h = this.hit(p);
    if (!h) return this.setCursor(this.vb[2] < WW - 1 ? 'grab' : 'default');
    if (h.k === 'rot') return this.setCursor('pointer');
    if (h.k === 'term' || h.k === 'wend') return this.setCursor('crosshair');
    if (h.k === 'comp' && this.store.comps.find((c) => c.id === h.id)?.t === 'switch') return this.setCursor('pointer');
    this.setCursor('grab');
  }
  private onDown = (e: FederatedPointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const st = this.store, p = this.toWorld(e.global), wasAll = st.sel.all, h = this.hit(p);
    if (h?.k === 'rot') { st.rotate(); return; }
    if (h?.k === 'wend') { this.D = { k: 'wend', i: h.i, side: h.side, p }; this.setCursor('crosshair'); st.select(null, h.i); }
    else if (h?.k === 'term') { this.D = { k: 'wire', f: h.key, p }; this.setCursor('crosshair'); st.select(null, null); }
    else if (h?.k === 'comp') {
      if (wasAll) { this.D = this.multi(p, st.comps, st.wires); this.setCursor('grabbing'); return; }
      const c = st.comps.find((c) => c.id === h.id)!; this.D = { k: 'move', id: c.id, dx: p[0] - c.x, dy: p[1] - c.y, sx: c.x, sy: c.y, mv: false }; this.setCursor(c.t === 'switch' ? 'pointer' : 'grabbing'); st.select(c.id, null);
    } else if (h?.k === 'wire') {
      if (wasAll) { this.D = this.multi(p, st.comps, st.wires); this.setCursor('grabbing'); return; }
      this.D = this.multi(p, [], [st.wires[h.i]]); if (this.D) this.setCursor('grabbing'); st.select(null, h.i);
    } else { st.select(null, null); if (this.vb[2] < WW - 1) { this.D = { k: 'pan', cx: e.global.x, cy: e.global.y, vb: [...this.vb] }; this.setCursor('grabbing'); } }
  };
  private onMove = (e: FederatedPointerEvent) => {
    const D = this.D; if (!D) { this.hoverCursor(this.toWorld(e.global)); return; } const st = this.store;
    if (D.k === 'pan') { const s = this.world.scale.x; this.setVB(D.vb[0] - (e.global.x - D.cx) / s, D.vb[1] - (e.global.y - D.cy) / s, D.vb[2]); return; }
    const p = this.toWorld(e.global), m = mapOf(st.comps);
    if (D.k === 'wire' || D.k === 'wend') { const t = snapTarget(st.comps, st.wires, m, p, 24, D.k === 'wend' ? D.i : -1); D.p = t ? termPos(m, t) : p; this.redraw(); }
    else if (D.k === 'move') {
      const c = st.comps.find((c) => c.id === D.id); if (!c) return;
      const nx = snapX(p[0] - D.dx), ny = snapY(p[1] - D.dy);
      if (!D.mv && (nx !== D.sx || ny !== D.sy)) { st.snap(); D.mv = true; }
      if (D.mv) { c.x = nx; c.y = ny; st.emit(); }
    } else if (D.k === 'multi') {
      const dx = Math.max(D.lx, Math.min(D.hx, Math.round((p[0] - D.p0[0]) / 25) * 25)), dy = Math.max(D.ly, Math.min(D.hy, Math.round((p[1] - D.p0[1]) / 25) * 25));
      if (!D.mv && (dx || dy)) { st.snap(); D.mv = true; }
      if (D.mv) { D.cs.forEach((a: any) => { a[0].x = a[1] + dx; a[0].y = a[2] + dy; }); D.es.forEach((a: any) => { a[0][a[1]] = [a[2] + dx, a[3] + dy]; }); st.emit(); }
    }
  };
  private onUp = (e: FederatedPointerEvent) => {
    const D = this.D; this.D = null; const st = this.store; if (!D) return;
    const p = this.toWorld(e.global), m = mapOf(st.comps);
    if (D.k === 'wire') {
      const k = snapTarget(st.comps, st.wires, m, p, 28), o = termPos(m, D.f);
      if (k && keyOf(k) !== D.f) {
        const dup = st.wires.some((w) => (keyOf(w.a) === D.f && keyOf(w.b) === keyOf(k)) || (keyOf(w.a) === keyOf(k) && keyOf(w.b) === D.f));
        if (!dup) { st.snap(); st.wires.push({ a: D.f, b: k }); st.sel.wire = st.wires.length - 1; }
      } else if (!k && Math.hypot(p[0] - o[0], p[1] - o[1]) > 45) { st.snap(); st.wires.push({ a: D.f, b: [snapX(p[0]), snapY(p[1])] }); st.sel.wire = st.wires.length - 1; }
    } else if (D.k === 'wend') {
      const w = st.wires[D.i];
      if (w) { const k = snapTarget(st.comps, st.wires, m, p, 28, D.i), other = D.side === 'a' ? w.b : w.a; st.snap(); w[D.side as 'a' | 'b'] = k && keyOf(k) !== keyOf(other) ? k : [snapX(p[0]), snapY(p[1])]; }
    } else if (D.k === 'move' && !D.mv) { const c = st.comps.find((c) => c.id === D.id); if (c?.t === 'switch') { st.snap(); c.on = !c.on; } }
    st.emit(); this.hoverCursor(p);
  };
  private onWheel = (e: FederatedWheelEvent) => this.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, this.toWorld(e.global));
}
