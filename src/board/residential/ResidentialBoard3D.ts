import { CONDUCTOR_META, isResLoadType, RES_CATALOG } from '../../engine/residential/catalog';
import { resMapOf } from '../../engine/residential/geometry';
import type { Pt, ResComp } from '../../engine/residential/types';
import type { ContextMenuRequest } from '../../education/types';
import type { ResidentialStore } from '../../residentialStore';
import {
  buildAllWires3D,
  clampCeilingHeightM,
  computeBuildingGeometry3D,
  distToPolyline2D,
  getCameraForPreset,
  getComponentElevationM,
  isPointInPolygon,
  metersToWorld2d,
  projectPoint3D,
  PX_PER_METER,
  unprojectFloorPoint,
  world2dToMeters,
  type BuildingGeometry3D,
  type Camera3D,
  type CameraPresetId,
  type ProjectedPt,
  type Pt3,
  type Viewport3D,
  type WallSegment3D,
} from './projection3d';
import { resSnapX, resSnapY } from '../../engine/residential/geometry';

export type Interaction3DTool = 'orbit' | 'pan' | 'move';

export interface HitTarget3D {
  kind: 'comp' | 'wire' | 'wall';
  id: string;
  wireIndex?: number;
  wallGroupId?: string;
  depth: number;
  poly?: Pt[];
  center?: Pt;
  wirePts?: Pt[];
}

export interface HoverInfo3D {
  kind: 'comp' | 'wire' | 'wall';
  label: string;
  sublabel?: string;
  screenX: number;
  screenY: number;
}

interface DrawableItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface FaceDef {
  verts: Pt3[];
  normal: Pt3;
  shade: number;
}

function shadeHex(hex: string, factor: number, alpha = 1): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  if (alpha >= 0.999) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function vecSub(a: Pt3, b: Pt3): Pt3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vecDot(a: Pt3, b: Pt3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function getCameraEye(cam: Camera3D): Pt3 {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  // متجه النظر للأمام نحو الهدف
  const fx = sy * cp;
  const fy = -cy * cp;
  const fz = -sp;
  return {
    x: cam.target.x - fx * cam.camDistM,
    y: cam.target.y - fy * cam.camDistM,
    z: cam.target.z - fz * cam.camDistM,
  };
}

function makeBoxFaces(
  cx: number,
  cy: number,
  z0: number,
  sx: number,
  sy: number,
  sz: number,
  yawRad = 0,
): { faces: FaceDef[]; corners: Pt3[]; center: Pt3 } {
  const hx = sx / 2;
  const hy = sy / 2;
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const rot = (lx: number, ly: number, z: number): Pt3 => ({
    x: cx + lx * c - ly * s,
    y: cy + lx * s + ly * c,
    z,
  });

  const p000 = rot(-hx, -hy, z0);
  const p100 = rot(hx, -hy, z0);
  const p110 = rot(hx, hy, z0);
  const p010 = rot(-hx, hy, z0);
  const p001 = rot(-hx, -hy, z0 + sz);
  const p101 = rot(hx, -hy, z0 + sz);
  const p111 = rot(hx, hy, z0 + sz);
  const p011 = rot(-hx, hy, z0 + sz);

  const rotN = (nx: number, ny: number, nz: number): Pt3 => ({
    x: nx * c - ny * s,
    y: nx * s + ny * c,
    z: nz,
  });

  const faces: FaceDef[] = [
    { verts: [p001, p101, p111, p011], normal: { x: 0, y: 0, z: 1 }, shade: 1.04 }, // أعلى
    { verts: [p000, p010, p110, p100], normal: { x: 0, y: 0, z: -1 }, shade: 0.72 }, // أسفل
    { verts: [p010, p110, p111, p011], normal: rotN(0, 1, 0), shade: 0.94 }, // +Y
    { verts: [p000, p100, p101, p001], normal: rotN(0, -1, 0), shade: 0.85 }, // -Y
    { verts: [p100, p110, p111, p101], normal: rotN(1, 0, 0), shade: 0.91 }, // +X
    { verts: [p000, p001, p011, p010], normal: rotN(-1, 0, 0), shade: 0.80 }, // -X
  ];

  return {
    faces,
    corners: [p000, p100, p110, p010, p001, p101, p111, p011],
    center: { x: cx, y: cy, z: z0 + sz / 2 },
  };
}

function makeWallSubBox(
  a: Pt,
  b: Pt,
  thicknessM: number,
  z0: number,
  z1: number,
): { faces: FaceDef[]; corners: Pt3[]; center: Pt3 } | null {
  if (z1 <= z0 + 0.005) return null;
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.01) return null;
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return makeBoxFaces(cx, cy, z0, len, thicknessM, z1 - z0, ang);
}

/** محرك العرض المعماري ثلاثي الأبعاد عبر Canvas 2D (بدون مكتبات خارجية وبدون استهلاك سياق WebGL إضافي) */
export class ResidentialBoard3D {
  cam: Camera3D = getCameraForPreset('iso');
  interactionTool: Interaction3DTool = 'orbit';
  onHover?: (info: HoverInfo3D | null) => void;
  onCameraChange?: (cam: Camera3D) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;

  private canvas?: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D;
  private host?: HTMLElement;
  private ro?: ResizeObserver;
  private unsub?: () => void;
  private destroyed = false;
  private paused = false;
  private lastCamSeq = -1;
  private lastBuild?: BuildingGeometry3D;
  private hitTargets: HitTarget3D[] = [];
  private vp: Viewport3D = { width: 800, height: 520 };
  private dpr = 1;
  private animFrame: number | null = null;
  private pulsePhase = 0;
  private lastRightDragMoved = false;

  private drag:
    | null
    | {
        mode: 'orbit' | 'pan' | 'move';
        startClient: Pt;
        lastClient: Pt;
        moved: boolean;
        startYaw: number;
        startPitch: number;
        startPanX: number;
        startPanY: number;
        moveCompId?: string;
        moveCompZ?: number;
        didSnap?: boolean;
      } = null;

  constructor(private store: ResidentialStore) {
    this.lastCamSeq = store.camera3dSeq;
    this.cam = getCameraForPreset(store.camera3dPreset, store.view3d.walls.ceilingHeightM);
  }

  init(host: HTMLElement, canvas: HTMLCanvasElement) {
    this.host = host;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.ctx = ctx;

    this.resizeCanvas();
    this.ro = new ResizeObserver(() => {
      if (this.destroyed) return;
      this.resizeCanvas();
      this.draw();
    });
    this.ro.observe(host);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('dblclick', this.onDblClick);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);

    this.unsub = this.store.subscribe(() => {
      if (this.destroyed) return;
      if (this.store.camera3dSeq !== this.lastCamSeq) {
        this.lastCamSeq = this.store.camera3dSeq;
        this.applyPreset(this.store.camera3dPreset);
      } else {
        this.draw();
      }
      this.syncPulseLoop();
    });

    this.draw();
    this.syncPulseLoop();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      if (this.animFrame !== null) {
        cancelAnimationFrame(this.animFrame);
        this.animFrame = null;
      }
    } else {
      this.resizeCanvas();
      this.draw();
      this.syncPulseLoop();
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.animFrame !== null) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    this.ro?.disconnect();
    this.unsub?.();
    this.canvas?.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas?.removeEventListener('dblclick', this.onDblClick);
    this.canvas?.removeEventListener('wheel', this.onWheel);
    this.canvas?.removeEventListener('contextmenu', this.onContextMenu);
  }

  setTool(tool: Interaction3DTool) {
    this.interactionTool = tool;
    if (this.canvas) {
      this.canvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'move' ? 'move' : 'grab';
    }
  }

  applyPreset(preset: CameraPresetId) {
    const ch = this.store.view3d.walls.ceilingHeightM;
    const next = getCameraForPreset(preset, ch);
    if (this.lastBuild) {
      const spanX = Math.max(3.5, this.lastBuild.boundsM.x2 - this.lastBuild.boundsM.x1);
      const spanY = Math.max(3.2, this.lastBuild.boundsM.y2 - this.lastBuild.boundsM.y1);
      const aspect = this.vp.width / Math.max(200, this.vp.height);
      const spanRatio = aspect < 1 ? spanX * 1.18 : Math.max(spanX * 0.88, spanY);
      if (spanRatio > 7.8) {
        next.zoom = Math.max(0.56, Math.min(1.12, (8.2 / spanRatio) * next.zoom));
      }
    }
    this.cam = next;
    this.onCameraChange?.(this.cam);
    this.draw();
  }

  zoomBy(factor: number) {
    const nz = Math.max(0.45, Math.min(2.8, this.cam.zoom * factor));
    this.cam = { ...this.cam, zoom: nz };
    this.onCameraChange?.(this.cam);
    this.draw();
  }

  setPerspective(persp: number) {
    this.cam = { ...this.cam, perspective: Math.max(0, Math.min(1, persp)) };
    this.onCameraChange?.(this.cam);
    this.draw();
  }

  resetCamera() {
    this.applyPreset(this.store.camera3dPreset);
  }

  private resizeCanvas() {
    if (!this.host || !this.canvas || !this.ctx) return;
    const w = Math.max(240, this.host.clientWidth);
    const h = Math.max(200, this.host.clientHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vp = { width: w, height: h };
    if (this.canvas.width !== Math.round(w * this.dpr) || this.canvas.height !== Math.round(h * this.dpr)) {
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
    }
  }

  private syncPulseLoop() {
    const hasPulse =
      !this.paused &&
      !this.destroyed &&
      this.store.view3d.viewMode !== '2d' &&
      ((this.store.safety.criticalCount > 0 && !this.store.isExamLocked()) ||
        Boolean(this.store.focusedAlertId));

    if (hasPulse && this.animFrame === null) {
      let lastTs = 0;
      const tick = (ts: number) => {
        if (this.destroyed || this.paused) {
          this.animFrame = null;
          return;
        }
        if (ts - lastTs >= 90) {
          lastTs = ts;
          this.pulsePhase = (this.pulsePhase + 0.35) % (Math.PI * 2);
          this.draw();
        }
        this.animFrame = requestAnimationFrame(tick);
      };
      this.animFrame = requestAnimationFrame(tick);
    } else if (!hasPulse && this.animFrame !== null) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
  }

  private project(p: Pt3): ProjectedPt {
    return projectPoint3D(p, this.cam, this.vp);
  }

  private fillPoly(ctx: CanvasRenderingContext2D, pts: ProjectedPt[], fill: string, stroke?: string, lw = 1) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  private drawBox(
    ctx: CanvasRenderingContext2D,
    eye: Pt3,
    box: { faces: FaceDef[]; corners: Pt3[] },
    baseHex: string,
    edgeHex: string,
    alpha = 1,
    lw = 0.9,
  ): Pt[] {
    const hullPts: Pt[] = [];
    for (const face of box.faces) {
      const c: Pt3 = {
        x: (face.verts[0].x + face.verts[2].x) / 2,
        y: (face.verts[0].y + face.verts[2].y) / 2,
        z: (face.verts[0].z + face.verts[2].z) / 2,
      };
      const toCam = vecSub(eye, c);
      if (vecDot(toCam, face.normal) <= 0.001) continue;
      const proj = face.verts.map((v) => this.project(v));
      this.fillPoly(ctx, proj, shadeHex(baseHex, face.shade, alpha), edgeHex, lw);
      for (const p of proj) hullPts.push([p.x, p.y]);
    }
    if (hullPts.length === 0) {
      return box.corners.map((v) => {
        const p = this.project(v);
        return [p.x, p.y];
      });
    }
    return hullPts;
  }

  private convexBoundsPoly(pts: Pt[]): Pt[] {
    if (pts.length <= 3) return pts;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    return [
      [minX - 4, minY - 4],
      [maxX + 4, minY - 4],
      [maxX + 4, maxY + 4],
      [minX - 4, maxY + 4],
    ];
  }

  private drawCylinderZ(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    z0: number,
    radiusM: number,
    heightM: number,
    fillHex: string,
    edgeHex: string,
  ): Pt[] {
    const segs = 12;
    const bot: ProjectedPt[] = [];
    const top: ProjectedPt[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const px = cx + Math.cos(a) * radiusM;
      const py = cy + Math.sin(a) * radiusM;
      bot.push(this.project({ x: px, y: py, z: z0 }));
      top.push(this.project({ x: px, y: py, z: z0 + heightM }));
    }

    const quads: { idx: number; depth: number; shade: number }[] = [];
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      const d = (bot[i].depth + bot[ni].depth + top[i].depth + top[ni].depth) / 4;
      const ang = ((i + 0.5) / segs) * Math.PI * 2;
      const shade = 0.84 + 0.16 * Math.cos(ang - 0.6);
      quads.push({ idx: i, depth: d, shade });
    }
    quads.sort((a, b) => b.depth - a.depth);
    for (const q of quads) {
      const ni = (q.idx + 1) % segs;
      this.fillPoly(
        ctx,
        [bot[q.idx], bot[ni], top[ni], top[q.idx]],
        shadeHex(fillHex, q.shade),
        shadeHex(edgeHex, 1, 0.35),
        0.7,
      );
    }
    this.fillPoly(ctx, top, shadeHex(fillHex, 1.04), edgeHex, 1);

    const pts: Pt[] = [...bot, ...top].map((p) => [p.x, p.y]);
    return this.convexBoundsPoly(pts);
  }

  private drawTag(
    ctx: CanvasRenderingContext2D,
    text: string,
    sx: number,
    sy: number,
    color = '#0f172a',
    bg = 'rgba(255,255,255,0.88)',
    border = 'rgba(148,163,184,0.65)',
  ) {
    ctx.save();
    ctx.font = '700 10.5px Tajawal, Tahoma, sans-serif';
    const w = ctx.measureText(text).width + 10;
    const h = 17;
    const x = sx - w / 2;
    const y = sy - h / 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, sx, sy + 0.5);
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas || this.destroyed) return;

    this.resizeCanvas();
    const { width, height } = this.vp;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // خلفية هندسية هادئة متناسقة مع هوية المختبر
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#eef2f7');
    bgGrad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const { comps, wires, sel, analysis, safety, focusedAlertId, view3d } = this.store;
    const wallsCfg = view3d.walls;
    const heightsCfg = view3d.heights;
    const ceilingH = clampCeilingHeightM(wallsCfg.ceilingHeightM);
    const geom = computeBuildingGeometry3D(comps, wallsCfg);
    this.lastBuild = geom;

    const eye = getCameraEye(this.cam);
    const examLocked = this.store.isExamLocked();
    const focusedAlert =
      !examLocked && focusedAlertId ? safety.alerts.find((a) => a.id === focusedAlertId) : undefined;

    const critComps = new Set<string>();
    const warnComps = new Set<string>();
    const critWires = new Set<number>();
    const warnWires = new Set<number>();
    if (!examLocked) {
      for (const a of safety.alerts) {
        if (a.severity === 'critical') {
          a.compIds.forEach((id) => critComps.add(id));
          a.wireIndices.forEach((idx) => critWires.add(idx));
        } else if (a.severity === 'warning') {
          a.compIds.forEach((id) => warnComps.add(id));
          a.wireIndices.forEach((idx) => warnWires.add(idx));
        }
      }
    }

    // 1. البلاطة المعمارية الأرضية والشبكة المترية (1م)
    const { x1, y1, x2, y2 } = geom.boundsM;
    const slabBox = makeBoxFaces((x1 + x2) / 2, (y1 + y2) / 2, -0.14, x2 - x1 + 0.16, y2 - y1 + 0.16, 0.14);
    this.drawBox(ctx, eye, slabBox, '#cbd5e1', '#94a3b8', 1, 1);

    // شبكة أرضية مترية خفيفة
    ctx.save();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
    ctx.lineWidth = 0.8;
    for (let gx = Math.ceil(x1); gx <= Math.floor(x2); gx += 1) {
      const a = this.project({ x: gx, y: y1, z: 0.002 });
      const b = this.project({ x: gx, y: y2, z: 0.002 });
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let gy = Math.ceil(y1); gy <= Math.floor(y2); gy += 1) {
      const a = this.project({ x: x1, y: gy, z: 0.002 });
      const b = this.project({ x: x2, y: gy, z: 0.002 });
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. أرضيات الغرف المميزة حسب التصنيف المعماري
    for (const room of geom.rooms) {
      const pts = [
        this.project({ x: room.x1M, y: room.y1M, z: 0.004 }),
        this.project({ x: room.x2M, y: room.y1M, z: 0.004 }),
        this.project({ x: room.x2M, y: room.y2M, z: 0.004 }),
        this.project({ x: room.x1M, y: room.y2M, z: 0.004 }),
      ];
      this.fillPoly(
        ctx,
        pts,
        shadeHex(room.meta.colorHex, 1.0, 0.13),
        shadeHex(room.meta.colorHex, 0.9, 0.45),
        1.2,
      );
      const centerP = this.project({
        x: (room.x1M + room.x2M) / 2,
        y: (room.y1M + room.y2M) / 2,
        z: 0.02,
      });
      this.drawTag(
        ctx,
        `${room.meta.icon} ${room.meta.shortLabel}`,
        centerP.x,
        centerP.y,
        room.meta.colorHex,
        'rgba(255,255,255,0.84)',
        shadeHex(room.meta.colorHex, 1, 0.4),
      );
    }

    // وهج أرضي للمصابيح المضاءة (تأثير الإضاءة الواقعية داخل الغرفة)
    for (const c of comps) {
      if (c.t !== 'lamp') continue;
      const cRes = analysis.compResults[c.id];
      if (!cRes?.active) continue;
      const p3 = world2dToMeters([c.x, c.y], geom.origin2d, 0.008);
      const fp = this.project(p3);
      const rPx = Math.max(24, fp.scale * 0.95);
      const grad = ctx.createRadialGradient(fp.x, fp.y, 4, fp.x, fp.y, rPx);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
      grad.addColorStop(0.55, 'rgba(253, 224, 71, 0.18)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, rPx, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawables: DrawableItem[] = [];
    const hitQueue: HitTarget3D[] = [];

    // 3. خزانة لوحة التوزيع الخلفية إذا وُجدت عناصر لوحة
    const boardComps = comps.filter(
      (c) =>
        c.room === 'board' ||
        c.t === 'main_breaker' ||
        c.t === 'rcd' ||
        c.t === 'mcb' ||
        c.t === 'n_bar' ||
        c.t === 'pe_bar',
    );
    if (boardComps.length > 0) {
      let bx1 = Infinity;
      let by1 = Infinity;
      let bx2 = -Infinity;
      let by2 = -Infinity;
      let bz1 = Infinity;
      let bz2 = -Infinity;
      for (const bc of boardComps) {
        const p = world2dToMeters([bc.x, bc.y], geom.origin2d, getComponentElevationM(bc, heightsCfg, ceilingH));
        bx1 = Math.min(bx1, p.x - 0.34);
        by1 = Math.min(by1, p.y - 0.25);
        bx2 = Math.max(bx2, p.x + 0.34);
        by2 = Math.max(by2, p.y + 0.25);
        bz1 = Math.min(bz1, p.z - 0.22);
        bz2 = Math.max(bz2, p.z + 0.24);
      }
      const cabCenter: Pt3 = { x: (bx1 + bx2) / 2, y: (by1 + by2) / 2, z: (bz1 + bz2) / 2 };
      const cabDepth = this.project(cabCenter).depth + 0.08;
      drawables.push({
        depth: cabDepth,
        draw: (c2d) => {
          const cab = makeBoxFaces(
            cabCenter.x,
            cabCenter.y,
            Math.max(0.05, bz1),
            bx2 - bx1,
            by2 - by1,
            0.05,
          );
          this.drawBox(c2d, eye, cab, '#e2e8f0', '#64748b', 0.85, 1);
        },
      });
    }

    // 4. الجدران الذكية (مصمتة / شفافة X-Ray / مخفية / مخفوضة / أبواب ونوافذ)
    const hiddenSet = new Set(wallsCfg.hiddenWallIds);
    for (const w of geom.walls) {
      const isIndividuallyHidden = hiddenSet.has(w.wallGroupId);
      const isHiddenMode = wallsCfg.mode === 'hidden' || isIndividuallyHidden;
      const effH = isHiddenMode ? 0.07 : w.heightM;
      const alpha = isHiddenMode ? 0.55 : wallsCfg.mode === 'transparent' ? 0.24 : 0.96;
      const wallHex = w.isPartition ? '#f1f5f9' : '#f8fafc';
      const edgeHex =
        wallsCfg.mode === 'transparent'
          ? 'rgba(71, 85, 105, 0.55)'
          : isHiddenMode
            ? 'rgba(100, 116, 139, 0.5)'
            : '#94a3b8';

      const midProj = this.project({
        x: (w.a[0] + w.b[0]) / 2,
        y: (w.a[1] + w.b[1]) / 2,
        z: effH * 0.45,
      });

      if (isHiddenMode) {
        // أثر منخفض على الأرضية لتحديد حدود الغرفة والجدران المخفية بوضوح
        drawables.push({
          depth: midProj.depth,
          draw: (c2d) => {
            const curb = makeWallSubBox(w.a, w.b, w.thicknessM, 0, 0.07);
            if (curb) this.drawBox(c2d, eye, curb, '#cbd5e1', edgeHex, 0.65, 0.8);
          },
        });
        continue;
      }

      if (!w.opening) {
        drawables.push({
          depth: midProj.depth,
          draw: (c2d) => {
            const box = makeWallSubBox(w.a, w.b, w.thicknessM, 0, effH);
            if (box) this.drawBox(c2d, eye, box, wallHex, edgeHex, alpha, 0.9);
          },
        });
      } else {
        const op = w.opening;
        const zBot = Math.min(effH, op.zBottomM);
        const zTop = Math.min(effH, op.zTopM);
        drawables.push({
          depth: midProj.depth,
          draw: (c2d) => {
            // عتبة سفلية للنافذة
            if (zBot > 0.02) {
              const sill = makeWallSubBox(w.a, w.b, w.thicknessM, 0, zBot);
              if (sill) this.drawBox(c2d, eye, sill, wallHex, edgeHex, alpha, 0.9);
            }
            // جسم الفتحة (زجاج نافذة أو باب خشبي مفتوح جزئياً)
            if (zTop > zBot + 0.08) {
              if (op.kind === 'window') {
                const glass = makeWallSubBox(w.a, w.b, w.thicknessM * 0.35, zBot, zTop);
                if (glass) {
                  this.drawBox(
                    c2d,
                    eye,
                    glass,
                    '#bae6fd',
                    '#0284c7',
                    wallsCfg.mode === 'transparent' ? 0.25 : 0.46,
                    1.1,
                  );
                }
              } else {
                // باب خشبي مفتوح بزاوية 40° دائماً نحو داخل الغرفة (باتجاه مركز المبنى)
                const leafLen = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * 0.86;
                const wallAng = Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
                const candA = wallAng - 0.72;
                const candB = wallAng + 0.72;
                const tipA: Pt = [w.a[0] + Math.cos(candA) * leafLen, w.a[1] + Math.sin(candA) * leafLen];
                const tipB: Pt = [w.a[0] + Math.cos(candB) * leafLen, w.a[1] + Math.sin(candB) * leafLen];
                const distA = Math.hypot(tipA[0], tipA[1]);
                const distB = Math.hypot(tipB[0], tipB[1]);
                const leafTip = distA <= distB ? tipA : tipB;
                const doorLeaf = makeWallSubBox(w.a, leafTip, 0.045, 0, zTop);
                if (doorLeaf) {
                  this.drawBox(c2d, eye, doorLeaf, '#d6b48a', '#78350f', alpha * 0.94, 0.9);
                }
              }
            }
            // عتب علوي فوق الباب أو النافذة
            if (effH > zTop + 0.04) {
              const lintel = makeWallSubBox(w.a, w.b, w.thicknessM, zTop, effH);
              if (lintel) this.drawBox(c2d, eye, lintel, wallHex, edgeHex, alpha, 0.9);
            }
          },
        });
      }
    }

    // 5. الأسلاك والقنوات ثلاثية الأبعاد (متصلة حقيقياً بارتفاعات الأقطاب والنزول الرأسي داخل الجدار)
    const wirePaths = buildAllWires3D(comps, wires, geom.origin2d, heightsCfg, ceilingH);
    const pulseOn = 0.55 + 0.45 * Math.sin(this.pulsePhase);

    for (const wp of wirePaths) {
      const idx = wp.wireIndex;
      const w = wp.wire;
      const wr = analysis.wireResults[w.id];
      const on = sel.wire === idx || sel.all;
      const isFocus = focusedAlert?.wireIndices.includes(idx) ?? false;
      const isCrit =
        !examLocked && (critWires.has(idx) || wr?.fault === 'short_ln' || wr?.fault === 'short_lpe');
      const isWarn = !examLocked && !isCrit && (warnWires.has(idx) || wr?.fault === 'role_mismatch');
      const hasAlert = isCrit || isWarn || isFocus;

      const projPts = wp.points.map((p) => this.project(p));
      const wireScreenPts: Pt[] = projPts.map((p) => [p.x, p.y]);
      const avgDepth =
        projPts.reduce((s, p) => s + p.depth, 0) / Math.max(1, projPts.length);

      hitQueue.push({
        kind: 'wire',
        id: w.id,
        wireIndex: idx,
        depth: avgDepth,
        wirePts: wireScreenPts,
      });

      const baseColor = CONDUCTOR_META[w.role].colorHex;
      const lwBase = w.gauge >= 6 ? 3.8 : w.gauge >= 4 ? 3.2 : w.gauge >= 2.5 ? 2.6 : 2.1;
      const lw = lwBase + (on ? 1.4 : 0) + (isFocus ? 1.1 : 0);

      for (let sIdx = 0; sIdx < wp.points.length - 1; sIdx++) {
        const pa = wp.points[sIdx];
        const pb = wp.points[sIdx + 1];
        const pA = projPts[sIdx];
        const pB = projPts[sIdx + 1];
        const segDepth = (pA.depth + pB.depth) / 2 - 0.02;
        const isVertical = Math.hypot(pa.x - pb.x, pa.y - pb.y) < 0.06 && Math.abs(pa.z - pb.z) > 0.1;

        drawables.push({
          depth: segDepth,
          draw: (c2d) => {
            c2d.save();
            c2d.lineCap = 'round';
            c2d.lineJoin = 'round';

            // أنبوب تغليف رمادي للنزول الرأسي داخل الجدران (لتمييز القنوات المدمجة)
            if (isVertical) {
              c2d.beginPath();
              c2d.moveTo(pA.x, pA.y);
              c2d.lineTo(pB.x, pB.y);
              c2d.strokeStyle = 'rgba(100, 116, 139, 0.28)';
              c2d.lineWidth = lw + 4.5;
              c2d.stroke();
            }

            if (on || hasAlert) {
              c2d.beginPath();
              c2d.moveTo(pA.x, pA.y);
              c2d.lineTo(pB.x, pB.y);
              c2d.strokeStyle = isCrit
                ? `rgba(220, 38, 38, ${(0.45 + 0.35 * pulseOn).toFixed(2)})`
                : isWarn
                  ? 'rgba(217, 119, 6, 0.55)'
                  : 'rgba(79, 70, 229, 0.5)';
              c2d.lineWidth = lw + (isFocus ? 7 : 5);
              c2d.stroke();
            }

            c2d.beginPath();
            c2d.moveTo(pA.x, pA.y);
            c2d.lineTo(pB.x, pB.y);
            c2d.strokeStyle = baseColor;
            c2d.lineWidth = lw;
            c2d.stroke();

            if (w.role === 'PE') {
              c2d.beginPath();
              c2d.setLineDash([5, 5]);
              c2d.moveTo(pA.x, pA.y);
              c2d.lineTo(pB.x, pB.y);
              c2d.strokeStyle = '#facc15';
              c2d.lineWidth = Math.max(1.2, lw - 0.8);
              c2d.stroke();
              c2d.setLineDash([]);
            } else if (wr?.energized && wr.currentA > 0.01) {
              // مؤشر نبضي خفيف لتدفق التيار الكهربائي الحي
              c2d.beginPath();
              c2d.setLineDash([4, 8]);
              c2d.lineDashOffset = -this.pulsePhase * 4;
              c2d.moveTo(pA.x, pA.y);
              c2d.lineTo(pB.x, pB.y);
              c2d.strokeStyle = 'rgba(255, 255, 255, 0.55)';
              c2d.lineWidth = Math.max(1, lw * 0.45);
              c2d.stroke();
              c2d.setLineDash([]);
            }
            c2d.restore();
          },
        });
      }
    }

    // 6. رسم جميع العناصر والتجهيزات الكهربائية الـ 20 بأشكال مجسمة حقيقية
    for (const c of comps) {
      const spec = RES_CATALOG[c.t];
      const zM = getComponentElevationM(c, heightsCfg, ceilingH);
      const pos3 = world2dToMeters([c.x, c.y], geom.origin2d, zM);
      const yawRad = (c.r * Math.PI) / 180;
      const cRes = analysis.compResults[c.id];
      const trippedAuto = cRes && cRes.trippedBy !== 'none' && cRes.trippedBy !== 'manual';
      const effectiveOn =
        c.t === 'teleruptor' || c.t === 'timer_stair'
          ? Boolean(cRes?.active)
          : c.t === 'main_breaker' || c.t === 'rcd' || c.t === 'mcb'
            ? c.on !== false && !trippedAuto
            : Boolean(c.on);

      const isSelected = sel.all || sel.comp === c.id;
      const isFocus = focusedAlert?.compIds.includes(c.id) ?? false;
      const isCrit = critComps.has(c.id);
      const isWarn = !isCrit && warnComps.has(c.id);

      const cProj = this.project(pos3);
      const itemDepth = cProj.depth - 0.04;

      drawables.push({
        depth: itemDepth,
        draw: (c2d) => {
          let polyPts: Pt[] = [];

          // عمود قياس الارتفاع Z إلى البلاط عند تحديد العنصر
          if (isSelected) {
            const floorP = this.project({ x: pos3.x, y: pos3.y, z: 0.01 });
            c2d.save();
            c2d.setLineDash([4, 4]);
            c2d.strokeStyle = '#4f46e5';
            c2d.lineWidth = 1.4;
            c2d.beginPath();
            c2d.moveTo(floorP.x, floorP.y);
            c2d.lineTo(cProj.x, cProj.y);
            c2d.stroke();
            c2d.setLineDash([]);
            c2d.restore();
          }

          if (c.t === 'water_heater') {
            polyPts = this.drawCylinderZ(
              c2d,
              pos3.x,
              pos3.y,
              Math.max(0.1, zM - 0.42),
              0.24,
              0.84,
              '#f8fafc',
              '#475569',
            );
            const ledP = this.project({ x: pos3.x, y: pos3.y + 0.24, z: zM - 0.25 });
            c2d.beginPath();
            c2d.arc(ledP.x, ledP.y, 4, 0, Math.PI * 2);
            c2d.fillStyle = cRes?.active ? '#f97316' : '#94a3b8';
            c2d.fill();
          } else if (c.t === 'washer') {
            const box = makeBoxFaces(pos3.x, pos3.y, 0.02, 0.62, 0.58, 0.85, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#f8fafc', '#475569', 1, 1);
            const drumP = this.project({ x: pos3.x, y: pos3.y + 0.3, z: 0.44 });
            c2d.beginPath();
            c2d.arc(drumP.x, drumP.y, Math.max(8, drumP.scale * 0.17), 0, Math.PI * 2);
            c2d.fillStyle = cRes?.active ? '#38bdf8' : '#334155';
            c2d.fill();
            c2d.strokeStyle = '#cbd5e1';
            c2d.lineWidth = 2;
            c2d.stroke();
          } else if (c.t === 'oven') {
            const box = makeBoxFaces(pos3.x, pos3.y, 0.02, 0.64, 0.6, 0.88, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#e2e8f0', '#334155', 1, 1);
            const winP = this.project({ x: pos3.x, y: pos3.y + 0.31, z: 0.45 });
            c2d.beginPath();
            c2d.roundRect(winP.x - 12, winP.y - 8, 24, 16, 2);
            c2d.fillStyle = cRes?.active ? '#fb923c' : '#1e293b';
            c2d.fill();
          } else if (c.t === 'ac_unit') {
            const box = makeBoxFaces(pos3.x, pos3.y, Math.max(0.2, zM - 0.14), 0.92, 0.24, 0.3, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#ffffff', '#64748b', 1, 1);
            if (cRes?.active) {
              const p1 = this.project({ x: pos3.x - 0.25, y: pos3.y + 0.15, z: zM - 0.16 });
              const p2 = this.project({ x: pos3.x + 0.25, y: pos3.y + 0.15, z: zM - 0.16 });
              c2d.strokeStyle = '#06b6d4';
              c2d.lineWidth = 2;
              c2d.beginPath();
              c2d.moveTo(p1.x, p1.y);
              c2d.lineTo(p2.x, p2.y);
              c2d.stroke();
            }
          } else if (c.t === 'lamp') {
            // مخروط ضوئي لطيف نحو الأسفل عند اشتعال المصباح
            if (cRes?.active) {
              const fCenter = this.project({ x: pos3.x, y: pos3.y, z: 0.02 });
              const leftF = this.project({ x: pos3.x - 0.55, y: pos3.y, z: 0.02 });
              const rightF = this.project({ x: pos3.x + 0.55, y: pos3.y, z: 0.02 });
              const cone = c2d.createLinearGradient(cProj.x, cProj.y, fCenter.x, fCenter.y);
              cone.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
              cone.addColorStop(1, 'rgba(254, 249, 195, 0.04)');
              c2d.fillStyle = cone;
              c2d.beginPath();
              c2d.moveTo(cProj.x, cProj.y);
              c2d.lineTo(leftF.x, leftF.y);
              c2d.lineTo(rightF.x, rightF.y);
              c2d.closePath();
              c2d.fill();
            }
            const baseBox = makeBoxFaces(pos3.x, pos3.y, zM, 0.26, 0.26, 0.06, yawRad);
            this.drawBox(c2d, eye, baseBox, '#f1f5f9', '#64748b', 1, 0.9);
            const rPx = Math.max(9, cProj.scale * 0.15);
            c2d.beginPath();
            c2d.arc(cProj.x, cProj.y + 3, rPx, 0, Math.PI * 2);
            c2d.fillStyle = cRes?.active ? '#fde047' : '#e2e8f0';
            c2d.fill();
            c2d.strokeStyle = cRes?.active ? '#d97706' : '#64748b';
            c2d.lineWidth = 1.6;
            c2d.stroke();
            polyPts = this.convexBoundsPoly([
              [cProj.x - rPx, cProj.y - rPx],
              [cProj.x + rPx, cProj.y + rPx],
            ]);
          } else if (
            c.t === 'supply' ||
            c.t === 'main_breaker' ||
            c.t === 'rcd' ||
            c.t === 'mcb' ||
            c.t === 'teleruptor' ||
            c.t === 'timer_stair'
          ) {
            const boxH = c.t === 'supply' ? 0.34 : 0.26;
            const boxW = c.t === 'supply' ? 0.28 : 0.22;
            const colHex =
              c.t === 'supply'
                ? '#dbeafe'
                : c.t === 'rcd'
                  ? '#ede9fe'
                  : c.t === 'main_breaker'
                    ? '#fef3c7'
                    : c.t === 'teleruptor' || c.t === 'timer_stair'
                      ? '#ccfbf1'
                      : '#f8fafc';
            const box = makeBoxFaces(pos3.x, pos3.y, zM - boxH / 2, boxW, 0.16, boxH, yawRad);
            polyPts = this.drawBox(c2d, eye, box, colHex, '#334155', 1, 1);

            // ذراع القاطع (Toggle lever)
            if (spec.hasToggle) {
              const leverZ = effectiveOn ? zM + 0.03 : zM - 0.03;
              const lp = this.project({ x: pos3.x, y: pos3.y + 0.09, z: leverZ });
              c2d.beginPath();
              c2d.roundRect(lp.x - 5, lp.y - 3, 10, 6, 2);
              c2d.fillStyle = trippedAuto ? '#dc2626' : effectiveOn ? '#16a34a' : '#64748b';
              c2d.fill();
            }
          } else if (c.t === 'n_bar' || c.t === 'pe_bar') {
            const colHex = c.t === 'n_bar' ? '#3b82f6' : '#22c55e';
            const box = makeBoxFaces(pos3.x, pos3.y, zM - 0.05, 0.32, 0.12, 0.1, yawRad);
            polyPts = this.drawBox(c2d, eye, box, colHex, '#1e293b', 1, 0.9);
          } else if (c.t === 'conduit') {
            const box = makeBoxFaces(pos3.x, pos3.y, zM - 0.04, 0.56, 0.09, 0.08, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#94a3b8', '#475569', 1, 0.9);
          } else if (c.t === 'junction_box') {
            const box = makeBoxFaces(pos3.x, pos3.y, zM - 0.09, 0.22, 0.22, 0.16, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#cbd5e1', '#475569', 1, 1);
          } else if (
            c.t === 'switch_1way' ||
            c.t === 'switch_2way' ||
            c.t === 'switch_intermediate' ||
            c.t === 'push_button'
          ) {
            const box = makeBoxFaces(pos3.x, pos3.y, zM - 0.09, 0.2, 0.12, 0.18, yawRad);
            polyPts = this.drawBox(c2d, eye, box, '#ffffff', '#475569', 1, 1);
            const rock = makeBoxFaces(
              pos3.x,
              pos3.y + 0.03,
              zM - 0.04,
              0.1,
              0.08,
              0.09,
              yawRad + (effectiveOn || c.way === 'B' ? 0.12 : -0.12),
            );
            this.drawBox(
              c2d,
              eye,
              rock,
              effectiveOn || c.way === 'B' ? '#e0e7ff' : '#e2e8f0',
              '#4f46e5',
              1,
              0.9,
            );
          } else {
            // مأخذ كهربائي 2P+T
            const wetBadge = c.zone === 'wet' || c.zone === 'bathroom';
            const box = makeBoxFaces(pos3.x, pos3.y, zM - 0.09, 0.2, 0.12, 0.18, yawRad);
            polyPts = this.drawBox(c2d, eye, box, wetBadge ? '#e0f2fe' : '#ffffff', '#334155', 1, 1);
            const pinP = this.project({ x: pos3.x, y: pos3.y + 0.06, z: zM + 0.02 });
            c2d.beginPath();
            c2d.arc(pinP.x, pinP.y, 2.5, 0, Math.PI * 2);
            c2d.fillStyle = '#ca8a04';
            c2d.fill();
          }

          // إطار التحديد والتنبيه حول العنصر المجسم
          const hull = polyPts.length >= 3 ? polyPts : this.convexBoundsPoly([[cProj.x, cProj.y]]);
          if (isSelected || isCrit || isWarn || isFocus) {
            const minX = Math.min(...hull.map((p) => p[0])) - 5;
            const minY = Math.min(...hull.map((p) => p[1])) - 5;
            const maxX = Math.max(...hull.map((p) => p[0])) + 5;
            const maxY = Math.max(...hull.map((p) => p[1])) + 5;
            c2d.save();
            c2d.strokeStyle = isCrit ? '#dc2626' : isWarn ? '#d97706' : '#4f46e5';
            c2d.lineWidth = isSelected || isFocus ? 2.6 : 2;
            if (!isFocus) c2d.setLineDash([5, 3]);
            c2d.beginPath();
            c2d.roundRect(minX, minY, maxX - minX, maxY - minY, 6);
            c2d.stroke();
            c2d.setLineDash([]);
            c2d.restore();
          }

          const lbl = c.label || spec.name;
          const topY = Math.min(...hull.map((p) => p[1])) - 12;
          const badge =
            trippedAuto
              ? `⚡ ${lbl}`
              : cRes && isResLoadType(c.t) && cRes.active
                ? `${lbl} · ${cRes.currentA.toFixed(1)}A`
                : `${lbl}`;
          this.drawTag(
            c2d,
            badge,
            cProj.x,
            topY,
            isCrit ? '#dc2626' : isSelected ? '#4f46e5' : '#0f172a',
            isSelected ? '#eef2ff' : 'rgba(255,255,255,0.9)',
            isSelected ? '#4f46e5' : 'rgba(148,163,184,0.65)',
          );

          if (isSelected) {
            this.drawTag(
              c2d,
              `Z = ${zM.toFixed(2)}m`,
              cProj.x,
              Math.max(...hull.map((p) => p[1])) + 14,
              '#4338ca',
              '#eef2ff',
              '#818cf8',
            );
          }

          hitQueue.push({
            kind: 'comp',
            id: c.id,
            depth: itemDepth,
            poly: hull,
            center: [cProj.x, cProj.y],
          });
        },
      });
    }

    // فرز الرسام (Painter's Algorithm): الأبعد أولاً ثم الأقرب
    drawables.sort((a, b) => b.depth - a.depth);
    for (const item of drawables) {
      item.draw(ctx);
    }

    // 7. السقف الشفاف الاختياري (إطار معماري وزجاج سقفي فائق الشفافية حتى لا يحجب المصابيح والتمديدات)
    if (wallsCfg.ceilingVisible) {
      const cPts = [
        this.project({ x: x1, y: y1, z: ceilingH }),
        this.project({ x: x2, y: y1, z: ceilingH }),
        this.project({ x: x2, y: y2, z: ceilingH }),
        this.project({ x: x1, y: y2, z: ceilingH }),
      ];
      this.fillPoly(ctx, cPts, 'rgba(226, 232, 240, 0.08)', 'rgba(71, 85, 105, 0.72)', 1.8);
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.lineWidth = 0.9;
      for (let gx = Math.ceil(x1); gx <= Math.floor(x2); gx += 1.5) {
        const a = this.project({ x: gx, y: y1, z: ceilingH });
        const b = this.project({ x: gx, y: y2, z: ceilingH });
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // ترتيب أهداف الالتقاط من الأقرب إلى الأبعد
    hitQueue.sort((a, b) => a.depth - b.depth);
    this.hitTargets = hitQueue;

    // بوصلة المحاور الهندسية (X, Y, Z) أسفل يمين/يسار اللوحة
    this.drawAxisGizmo(ctx, 48, height - 48);

    ctx.restore();
  }

  private drawAxisGizmo(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    const cy = Math.cos(this.cam.yaw);
    const sy = Math.sin(this.cam.yaw);
    const cp = Math.cos(this.cam.pitch);
    const sp = Math.sin(this.cam.pitch);

    const projDir = (dx: number, dy: number, dz: number): [number, number] => {
      const cx = dx * cy + dy * sy;
      const cf = dx * sy - dy * cy;
      const up = cf * sp + dz * cp;
      return [ox + cx * 24, oy - up * 24];
    };

    const axes: { label: string; color: string; v: [number, number, number] }[] = [
      { label: 'X', color: '#dc2626', v: [1, 0, 0] },
      { label: 'Y', color: '#16a34a', v: [0, 1, 0] },
      { label: 'Z', color: '#2563eb', v: [0, 0, 1] },
    ];

    ctx.save();
    ctx.beginPath();
    ctx.arc(ox, oy, 30, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const ax of axes) {
      const [px, py] = projDir(ax.v[0], ax.v[1], ax.v[2]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(px, py);
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '800 9.5px Tahoma, sans-serif';
      ctx.fillStyle = ax.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ax.label, ox + (px - ox) * 1.24, oy + (py - oy) * 1.24);
    }
    ctx.restore();
  }

  private canvasPtFromEvent(e: PointerEvent | MouseEvent): Pt | null {
    if (!this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  hitTestScreen(pt: Pt): HitTarget3D | null {
    // الأولوية للعناصر أولاً ثم الأسلاك من الأقرب للأبعد
    for (const t of this.hitTargets) {
      if (t.kind === 'comp' && t.poly && isPointInPolygon(pt, t.poly)) {
        return t;
      }
    }
    for (const t of this.hitTargets) {
      if (t.kind === 'comp' && t.center && Math.hypot(pt[0] - t.center[0], pt[1] - t.center[1]) <= 16) {
        return t;
      }
    }
    for (const t of this.hitTargets) {
      if (t.kind === 'wire' && t.wirePts && distToPolyline2D(pt, t.wirePts) <= 9) {
        return t;
      }
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    const pt = this.canvasPtFromEvent(e);
    if (!pt) return;
    if (e.button === 2) {
      this.lastRightDragMoved = false;
    }

    const hit = this.hitTestScreen(pt);
    const isPanBtn = e.button === 1 || e.button === 2 || e.shiftKey || this.interactionTool === 'pan';

    if (!isPanBtn && this.interactionTool === 'move' && hit?.kind === 'comp') {
      const comp = this.store.comps.find((c) => c.id === hit.id);
      if (comp) {
        const zM = getComponentElevationM(comp, this.store.view3d.heights, this.store.view3d.walls.ceilingHeightM);
        this.store.select(comp.id, null);
        this.drag = {
          mode: 'move',
          startClient: [e.clientX, e.clientY],
          lastClient: [e.clientX, e.clientY],
          moved: false,
          startYaw: this.cam.yaw,
          startPitch: this.cam.pitch,
          startPanX: this.cam.panX,
          startPanY: this.cam.panY,
          moveCompId: comp.id,
          moveCompZ: zM,
          didSnap: false,
        };
        return;
      }
    }

    if (e.button === 0 || e.button === 1 || e.button === 2) {
      this.drag = {
        mode: isPanBtn ? 'pan' : 'orbit',
        startClient: [e.clientX, e.clientY],
        lastClient: [e.clientX, e.clientY],
        moved: false,
        startYaw: this.cam.yaw,
        startPitch: this.cam.pitch,
        startPanX: this.cam.panX,
        startPanY: this.cam.panY,
      };
      if (this.canvas) this.canvas.style.cursor = 'grabbing';
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const d = this.drag;
    if (d) {
      const dx = e.clientX - d.startClient[0];
      const dy = e.clientY - d.startClient[1];
      if (!d.moved && Math.hypot(dx, dy) >= 5) {
        d.moved = true;
      }
      if (d.moved) {
        if (d.mode === 'pan') {
          this.cam = {
            ...this.cam,
            panX: d.startPanX + dx,
            panY: d.startPanY + dy,
          };
          this.onCameraChange?.(this.cam);
          this.draw();
        } else if (d.mode === 'orbit') {
          const nextYaw = d.startYaw + dx * 0.0085;
          const nextPitch = Math.max(0.05, Math.min(Math.PI / 2 - 0.002, d.startPitch + dy * 0.0075));
          this.cam = {
            ...this.cam,
            preset: 'free',
            yaw: nextYaw,
            pitch: nextPitch,
          };
          this.onCameraChange?.(this.cam);
          this.draw();
        } else if (d.mode === 'move' && d.moveCompId && this.lastBuild) {
          const pt = this.canvasPtFromEvent(e);
          if (pt) {
            const p3 = unprojectFloorPoint(pt, d.moveCompZ ?? 1.15, this.cam, this.vp);
            const comp = this.store.comps.find((c) => c.id === d.moveCompId);
            if (p3 && comp) {
              const w2 = metersToWorld2d(p3, this.lastBuild.origin2d);
              const nx = resSnapX(w2[0]);
              const ny = resSnapY(w2[1]);
              if (nx !== comp.x || ny !== comp.y) {
                if (!d.didSnap) {
                  this.store.snap();
                  d.didSnap = true;
                }
                comp.x = nx;
                comp.y = ny;
                this.store.emit();
              }
            }
          }
        }
      }
      d.lastClient = [e.clientX, e.clientY];
      return;
    }

    const pt = this.canvasPtFromEvent(e);
    if (!pt || !this.canvas) return;
    const hit = this.hitTestScreen(pt);
    if (hit?.kind === 'comp') {
      const comp = this.store.comps.find((c) => c.id === hit.id);
      if (comp) {
        const spec = RES_CATALOG[comp.t];
        const zM = getComponentElevationM(comp, this.store.view3d.heights, this.store.view3d.walls.ceilingHeightM);
        this.canvas.style.cursor = spec.hasToggle ? 'pointer' : 'grab';
        this.onHover?.({
          kind: 'comp',
          label: comp.label || spec.name,
          sublabel: `Z = ${zM.toFixed(2)}m${spec.hasToggle ? ' · انقر للتحديد / نقر مزدوج للتبديل' : ''}`,
          screenX: pt[0],
          screenY: pt[1],
        });
        return;
      }
    }
    if (hit?.kind === 'wire' && hit.wireIndex !== undefined) {
      const w = this.store.wires[hit.wireIndex];
      if (w) {
        this.canvas.style.cursor = 'pointer';
        this.onHover?.({
          kind: 'wire',
          label: `${CONDUCTOR_META[w.role].label}`,
          sublabel: `المقطع ${w.gauge}mm²`,
          screenX: pt[0],
          screenY: pt[1],
        });
        return;
      }
    }
    this.canvas.style.cursor = this.interactionTool === 'pan' ? 'grab' : 'grab';
    this.onHover?.(null);
  };

  private onPointerUp = (e: PointerEvent) => {
    const d = this.drag;
    this.drag = null;
    if (this.canvas) {
      this.canvas.style.cursor = 'grab';
    }
    if (!d) return;
    if (e.button === 2) {
      this.lastRightDragMoved = d.moved;
    }

    if (!d.moved && e.button === 0) {
      const pt = this.canvasPtFromEvent(e);
      if (!pt) return;
      const hit = this.hitTestScreen(pt);
      if (hit?.kind === 'comp') {
        this.store.select(hit.id, null);
      } else if (hit?.kind === 'wire' && hit.wireIndex !== undefined) {
        this.store.select(null, hit.wireIndex);
      } else {
        this.store.select(null, null);
      }
    }
  };

  private onDblClick = (e: MouseEvent) => {
    const pt = this.canvasPtFromEvent(e);
    if (!pt) return;
    const hit = this.hitTestScreen(pt);
    if (hit?.kind === 'comp') {
      const comp = this.store.comps.find((c) => c.id === hit.id);
      if (comp && RES_CATALOG[comp.t].hasToggle) {
        this.store.toggleComp(comp.id);
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    const dragged = this.lastRightDragMoved || Boolean(this.drag?.moved);
    this.lastRightDragMoved = false;
    if (dragged || !this.onContextMenuReq) return;
    const pt = this.canvasPtFromEvent(e);
    if (!pt) return;
    const hit = this.hitTestScreen(pt);
    if (hit?.kind === 'comp') {
      const comp = this.store.comps.find((c) => c.id === hit.id);
      if (!comp) return;
      this.drag = null;
      this.store.select(comp.id, null);
      this.onContextMenuReq({
        kind: 'comp',
        domain: 'residential',
        componentId: comp.t,
        label: comp.label || RES_CATALOG[comp.t].name,
        compId: comp.id,
        hasToggle: RES_CATALOG[comp.t].hasToggle,
        clientX: e.clientX,
        clientY: e.clientY,
      });
      return;
    }
    if (hit?.kind === 'wire' && hit.wireIndex !== undefined) {
      const w = this.store.wires[hit.wireIndex];
      if (!w) return;
      this.drag = null;
      this.store.select(null, hit.wireIndex);
      this.onContextMenuReq({
        kind: 'wire',
        domain: 'residential',
        componentId: `wire:${w.role}`,
        label: `موصل ${CONDUCTOR_META[w.role].short} (${w.gauge}mm²)`,
        wireIndex: hit.wireIndex,
        isWireCorner: Boolean(w.corner),
        clientX: e.clientX,
        clientY: e.clientY,
      });
    }
  };

  getBuildingGeometrySnapshot(): BuildingGeometry3D {
    return computeBuildingGeometry3D(this.store.comps, this.store.view3d.walls);
  }

  getWireCountSummary() {
    const m = resMapOf(this.store.comps);
    return { comps: m.size, wires: this.store.wires.length, pxPerMeter: PX_PER_METER };
  }
}
