import { getWireRoomFootprint, RES_ROOM_META, type ResRoomMeta } from '../../engine/residential/building';
import { RES_CATALOG } from '../../engine/residential/catalog';
import { resMapOf, resTermPos, resWirePts, type ResCompMap } from '../../engine/residential/geometry';
import type { Pt, ResComp, ResCompType, ResRoomId, ResWire } from '../../engine/residential/types';

export type ResViewMode = '2d' | '3d' | 'dual';
export type CameraPresetId = 'iso' | 'top' | 'front' | 'side' | 'free';
export type WallDisplayMode = 'solid' | 'transparent' | 'hidden';

/** المقياس الهندسي المعتمد: 100 بكسل في المخطط 2D = 1.0 متر حقيقي */
export const PX_PER_METER = 100;

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

export interface Camera3D {
  preset: CameraPresetId;
  /** زاوية الدوران الأفقي (راديان): 0 = النظر من الجنوب (+Y) نحو الشمال (-Y) */
  yaw: number;
  /** زاوية الميل الرأسي (راديان): 0 = أفقي جانبي/أمامي، PI/2 = علوي عمودي */
  pitch: number;
  /** معامل التكبير */
  zoom: number;
  /** الإزاحة بالبكسل على الشاشة */
  panX: number;
  panY: number;
  /** شدة الإسقاط المنظوري الحقيقي: 0 = شبه متوازي، 1 = منظوري قوي */
  perspective: number;
  /** المسافة المرجعية للكاميرا بالمتر */
  camDistM: number;
  /** مركز المشهد بالمتر */
  target: Pt3;
}

export interface Viewport3D {
  width: number;
  height: number;
  baseScale?: number;
}

export interface ProjectedPt {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

export interface SmartWallSettings {
  mode: WallDisplayMode;
  /** نسبة ارتفاع الجدران الظاهرة (0.25 .. 1.0) لعمل مقطع أفقي cutaway */
  heightRatio: number;
  ceilingVisible: boolean;
  ceilingHeightM: number;
  hiddenWallIds: string[];
}

export interface ZHeightSettings {
  typeHeights: Partial<Record<ResCompType, number>>;
  zOverrides: Record<string, number>;
  conduitDropMode: 'ceiling' | 'chase';
}

export interface Res3DSettings {
  viewMode: ResViewMode;
  walls: SmartWallSettings;
  heights: ZHeightSettings;
}

/** الارتفاعات التعليمية القياسية (بالمتر فوق مستوى البلاط Z = 0) */
export const DEFAULT_TYPE_HEIGHTS_M: Record<ResCompType, number> = {
  supply: 1.68,
  main_breaker: 1.62,
  rcd: 1.62,
  mcb: 1.62,
  n_bar: 1.48,
  pe_bar: 1.40,
  teleruptor: 1.62,
  timer_stair: 1.62,
  switch_1way: 1.15,
  switch_2way: 1.15,
  switch_intermediate: 1.15,
  push_button: 1.15,
  socket: 0.30,
  lamp: 2.74,
  junction_box: 2.45,
  conduit: 2.45,
  water_heater: 1.92,
  washer: 0.52,
  ac_unit: 2.35,
  oven: 0.85,
};

export const DEFAULT_CEILING_HEIGHT_M = 2.8;

export const DEFAULT_WALL_SETTINGS: SmartWallSettings = {
  mode: 'solid',
  heightRatio: 0.78,
  ceilingVisible: false,
  ceilingHeightM: DEFAULT_CEILING_HEIGHT_M,
  hiddenWallIds: [],
};

export const DEFAULT_Z_HEIGHT_SETTINGS: ZHeightSettings = {
  typeHeights: {},
  zOverrides: {},
  conduitDropMode: 'ceiling',
};

export const DEFAULT_RES_3D_SETTINGS: Res3DSettings = {
  viewMode: '2d',
  walls: DEFAULT_WALL_SETTINGS,
  heights: DEFAULT_Z_HEIGHT_SETTINGS,
};

export interface WallOpening3D {
  kind: 'door' | 'window';
  /** موضع بداية الفتحة نسبةً لطول قطعة الجدار [0..1] */
  t0: number;
  /** موضع نهاية الفتحة نسبةً لطول قطعة الجدار [0..1] */
  t1: number;
  zBottomM: number;
  zTopM: number;
}

export interface WallSegment3D {
  id: string;
  label: string;
  wallGroupId: string;
  a: Pt; // بالمتر
  b: Pt; // بالمتر
  thicknessM: number;
  heightM: number;
  isPartition: boolean;
  opening?: WallOpening3D;
}

export interface RoomFloor3D {
  roomId: ResRoomId;
  meta: ResRoomMeta;
  x1M: number;
  y1M: number;
  x2M: number;
  y2M: number;
}

export interface WallInfo3D {
  id: string;
  label: string;
  isPartition: boolean;
}

export interface BuildingGeometry3D {
  origin2d: Pt;
  boundsM: { x1: number; y1: number; x2: number; y2: number };
  rooms: RoomFloor3D[];
  walls: WallSegment3D[];
  wallRegistry: WallInfo3D[];
  ceilingHeightM: number;
}

export interface Wire3DPath {
  wireIndex: number;
  wire: ResWire;
  points: Pt3[];
  zStartM: number;
  zEndM: number;
  runZM: number;
}

export const CAMERA_PRESET_LABELS: Record<CameraPresetId, string> = {
  iso: 'منظور 3D',
  top: 'علوي',
  front: 'أمامي',
  side: 'جانبي',
  free: 'حر',
};

export function clampCeilingHeightM(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_CEILING_HEIGHT_M;
  return Math.max(2.3, Math.min(3.8, Math.round(v * 20) / 20));
}

export function clampWallHeightRatio(v: number): number {
  if (!Number.isFinite(v)) return 0.88;
  return Math.max(0.2, Math.min(1, Math.round(v * 20) / 20));
}

export function getConduitRunHeightM(ceilingHeightM: number): number {
  return Math.max(1.9, Math.min(ceilingHeightM - 0.24, 2.5));
}

/** حساب الارتفاع الرأسي الفعلي (بالمتر) لعنصر تركيب مع احترام المنطقة الرطبة وإعدادات الدرس/المستخدم */
export function getComponentDefaultElevationM(
  comp: ResComp,
  ceilingHeightM = DEFAULT_CEILING_HEIGHT_M,
  typeHeights?: Partial<Record<ResCompType, number>>,
): number {
  const ch = clampCeilingHeightM(ceilingHeightM);
  const customType = typeHeights?.[comp.t];
  if (typeof customType === 'number' && Number.isFinite(customType)) {
    if (comp.t === 'socket' && (comp.zone === 'wet' || comp.zone === 'bathroom') && customType < 0.8) {
      return Math.min(ch - 0.1, 1.15);
    }
    return Math.max(0.05, Math.min(ch - 0.04, customType));
  }
  if (comp.t === 'lamp') {
    return Math.max(1.8, Math.round((ch - 0.06) * 100) / 100);
  }
  if (comp.t === 'socket' && (comp.zone === 'wet' || comp.zone === 'bathroom')) {
    return Math.min(ch - 0.1, 1.15);
  }
  if (comp.t === 'junction_box' || comp.t === 'conduit') {
    return Math.min(ch - 0.18, DEFAULT_TYPE_HEIGHTS_M[comp.t]);
  }
  if (comp.t === 'ac_unit') {
    return Math.min(ch - 0.28, DEFAULT_TYPE_HEIGHTS_M.ac_unit);
  }
  return Math.max(0.05, Math.min(ch - 0.04, DEFAULT_TYPE_HEIGHTS_M[comp.t]));
}

export function getComponentElevationM(
  comp: ResComp,
  heights: ZHeightSettings,
  ceilingHeightM = DEFAULT_CEILING_HEIGHT_M,
): number {
  const ch = clampCeilingHeightM(ceilingHeightM);
  const ov = heights.zOverrides[comp.id];
  if (typeof ov === 'number' && Number.isFinite(ov)) {
    return Math.max(0.05, Math.min(ch - 0.03, Math.round(ov * 100) / 100));
  }
  return getComponentDefaultElevationM(comp, ch, heights.typeHeights);
}

/** تحويل نقطة من إحداثيات المخطط 2D (بكسل) إلى الفضاء المعماري 3D (متر) */
export function world2dToMeters(p2d: Pt, origin2d: Pt, zMeters = 0): Pt3 {
  return {
    x: (p2d[0] - origin2d[0]) / PX_PER_METER,
    y: (p2d[1] - origin2d[1]) / PX_PER_METER,
    z: zMeters,
  };
}

/** التحويل العكسي من الفضاء 3D (متر) إلى إحداثيات المخطط 2D (بكسل) */
export function metersToWorld2d(p3d: Pick<Pt3, 'x' | 'y'>, origin2d: Pt): Pt {
  return [origin2d[0] + p3d.x * PX_PER_METER, origin2d[1] + p3d.y * PX_PER_METER];
}

export function computeBaseScale(vp: Viewport3D): number {
  if (vp.baseScale && vp.baseScale > 0) return vp.baseScale;
  const minDim = Math.max(240, Math.min(vp.width, vp.height));
  return minDim / 11.2;
}

/** إسقاط نقطة 3D باستخدام كاميرا دوارة ومنظور حقيقي قابل للتعديل */
export function projectPoint3D(p: Pt3, cam: Camera3D, vp: Viewport3D): ProjectedPt {
  const wx = p.x - cam.target.x;
  const wy = p.y - cam.target.y;
  const wz = p.z - cam.target.z;

  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);

  // محاور الكاميرا: right = (cos y, sin y, 0), forward_ground = (sin y, -cos y, 0)
  const cx = wx * cy + wy * sy;
  const cf = wx * sy - wy * cy;

  // عمق النقطة بعيداً عن الكاميرا والارتفاع على الشاشة
  const depth = cf * cp - wz * sp;
  const camUp = cf * sp + wz * cp;

  const persp = Math.max(0, Math.min(1, cam.perspective));
  const dist = Math.max(2.0, cam.camDistM + depth);
  const pScale = (1 - persp) + persp * (cam.camDistM / dist);

  const pxScale = computeBaseScale(vp) * cam.zoom * pScale;
  return {
    x: vp.width / 2 + cam.panX + cx * pxScale,
    y: vp.height / 2 + cam.panY - camUp * pxScale,
    depth,
    scale: pxScale,
  };
}

/** عكس الإسقاط من إحداثيات الشاشة إلى مستوى أفقي ذي ارتفاع zMeters معروف */
export function unprojectFloorPoint(
  screen: Pt,
  zMeters: number,
  cam: Camera3D,
  vp: Viewport3D,
): Pt3 | null {
  const sp = Math.sin(cam.pitch);
  const cp = Math.cos(cam.pitch);
  if (Math.abs(sp) < 0.04) return null;

  const basePx = computeBaseScale(vp) * cam.zoom;
  if (basePx <= 1e-4) return null;

  const sx = (screen[0] - vp.width / 2 - cam.panX) / basePx;
  const sy = -(screen[1] - vp.height / 2 - cam.panY) / basePx;
  const wz = zMeters - cam.target.z;
  const persp = Math.max(0, Math.min(1, cam.perspective));

  // حل عددي دقيق وسريع لـ cf ثم استنتاج cx
  let cf = (sy - wz * cp) / sp;
  for (let i = 0; i < 10; i++) {
    const depth = cf * cp - wz * sp;
    const dist = Math.max(2.0, cam.camDistM + depth);
    const pScale = (1 - persp) + persp * (cam.camDistM / dist);
    const nextCf = (sy / pScale - wz * cp) / sp;
    if (Math.abs(nextCf - cf) < 1e-7) {
      cf = nextCf;
      break;
    }
    cf = nextCf;
  }

  const finalDepth = cf * cp - wz * sp;
  const finalDist = Math.max(2.0, cam.camDistM + finalDepth);
  const finalScale = (1 - persp) + persp * (cam.camDistM / finalDist);
  const cx = sx / finalScale;

  const cy = Math.cos(cam.yaw);
  const syn = Math.sin(cam.yaw);
  const wx = cx * cy + cf * syn + cam.target.x;
  const wy = cx * syn - cf * cy + cam.target.y;

  return { x: wx, y: wy, z: zMeters };
}

export function getCameraForPreset(
  preset: CameraPresetId,
  ceilingHeightM = DEFAULT_CEILING_HEIGHT_M,
  targetXY: Pt = [0, 0],
): Camera3D {
  const target: Pt3 = {
    x: targetXY[0],
    y: targetXY[1],
    z: Math.min(1.35, ceilingHeightM * 0.44),
  };
  switch (preset) {
    case 'top':
      return {
        preset: 'top',
        yaw: 0,
        pitch: Math.PI / 2 - 0.002,
        zoom: 1.05,
        panX: 0,
        panY: 0,
        perspective: 0.06,
        camDistM: 18,
        target,
      };
    case 'front':
      return {
        preset: 'front',
        yaw: 0,
        pitch: 0.14,
        zoom: 1.08,
        panX: 0,
        panY: 16,
        perspective: 0.52,
        camDistM: 14,
        target,
      };
    case 'side':
      return {
        preset: 'side',
        yaw: Math.PI / 2,
        pitch: 0.16,
        zoom: 1.05,
        panX: 0,
        panY: 16,
        perspective: 0.52,
        camDistM: 14,
        target,
      };
    case 'free':
      return {
        preset: 'free',
        yaw: -0.52,
        pitch: 0.44,
        zoom: 1.08,
        panX: 0,
        panY: 8,
        perspective: 0.72,
        camDistM: 12.5,
        target,
      };
    case 'iso':
    default:
      return {
        preset: 'iso',
        yaw: 0.56,
        pitch: 0.56,
        zoom: 1.05,
        panX: 0,
        panY: 8,
        perspective: 0.58,
        camDistM: 13.5,
        target,
      };
  }
}

export function isPointInPolygon(pt: Pt, poly: readonly Pt[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distToPolyline2D(pt: Pt, pts: readonly Pt[]): number {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((pt[0] - ax) * dx + (pt[1] - ay) * dy) / l2)) : 0;
    const d = Math.hypot(pt[0] - (ax + t * dx), pt[1] - (ay + t * dy));
    if (d < minD) minD = d;
  }
  return minD;
}

/** تقسيم الجدار الطويل إلى مقاطع منتظمة (≈ 1.3م) لضمان فرز عمق Painter صحيح بدقة معمارية */
function subdivideWallSegment(
  wallGroupId: string,
  label: string,
  a: Pt,
  b: Pt,
  thicknessM: number,
  heightM: number,
  isPartition: boolean,
  opening?: WallOpening3D,
): WallSegment3D[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const totalLen = Math.hypot(dx, dy);
  if (totalLen < 0.15) return [];

  // إذا وُجدت فتحة باب أو نافذة، نقسم الجدار إلى: ما قبل الفتحة، الفتحة، وما بعدها
  const slices: { t0: number; t1: number; op?: WallOpening3D }[] = [];
  if (opening && opening.t1 > opening.t0) {
    if (opening.t0 > 0.02) slices.push({ t0: 0, t1: opening.t0 });
    slices.push({
      t0: opening.t0,
      t1: opening.t1,
      op: { ...opening, t0: 0, t1: 1 },
    });
    if (opening.t1 < 0.98) slices.push({ t0: opening.t1, t1: 1 });
  } else {
    slices.push({ t0: 0, t1: 1 });
  }

  const out: WallSegment3D[] = [];
  let idx = 0;
  for (const s of slices) {
    const sa: Pt = [a[0] + dx * s.t0, a[1] + dy * s.t0];
    const sb: Pt = [a[0] + dx * s.t1, a[1] + dy * s.t1];
    const segLen = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]);
    const chunks = s.op ? 1 : Math.max(1, Math.ceil(segLen / 1.35));
    for (let k = 0; k < chunks; k++) {
      const f0 = k / chunks;
      const f1 = (k + 1) / chunks;
      out.push({
        id: `${wallGroupId}#${idx++}`,
        label,
        wallGroupId,
        a: [sa[0] + (sb[0] - sa[0]) * f0, sa[1] + (sb[1] - sa[1]) * f0],
        b: [sa[0] + (sb[0] - sa[0]) * f1, sa[1] + (sb[1] - sa[1]) * f1],
        thicknessM,
        heightM,
        isPartition,
        ...(s.op ? { opening: s.op } : {}),
      });
    }
  }
  return out;
}

/** حساب الهندسة المعمارية ثلاثية الأبعاد (الأرضيات، الجدران المحيطية والداخلية، الأبواب والنوافذ، والسقف) */
export function computeBuildingGeometry3D(
  comps: readonly ResComp[],
  wallSettings: SmartWallSettings,
): BuildingGeometry3D {
  const ceilingHeightM = clampCeilingHeightM(wallSettings.ceilingHeightM);
  const ratio = clampWallHeightRatio(wallSettings.heightRatio);
  const effectiveWallH = ceilingHeightM * ratio;

  const rawRooms = getWireRoomFootprint(comps);
  let min2x = Infinity;
  let min2y = Infinity;
  let max2x = -Infinity;
  let max2y = -Infinity;

  for (const c of comps) {
    const spec = RES_CATALOG[c.t];
    min2x = Math.min(min2x, c.x - spec.width / 2 - 48);
    min2y = Math.min(min2y, c.y - spec.height / 2 - 58);
    max2x = Math.max(max2x, c.x + spec.width / 2 + 48);
    max2y = Math.max(max2y, c.y + spec.height / 2 + 44);
  }
  for (const r of rawRooms) {
    min2x = Math.min(min2x, r.x1 - 24);
    min2y = Math.min(min2y, r.y1 - 24);
    max2x = Math.max(max2x, r.x2 + 24);
    max2y = Math.max(max2y, r.y2 + 24);
  }

  if (!Number.isFinite(min2x)) {
    min2x = 120;
    min2y = 100;
    max2x = 960;
    max2y = 540;
  }

  // ضمان أبعاد معمارية واضحة ومريحة للغرفة أو الشقة
  if (max2x - min2x < 360) {
    const cx = (min2x + max2x) / 2;
    min2x = cx - 180;
    max2x = cx + 180;
  }
  if (max2y - min2y < 280) {
    const cy = (min2y + max2y) / 2;
    min2y = cy - 140;
    max2y = cy + 140;
  }

  const origin2d: Pt = [(min2x + max2x) / 2, (min2y + max2y) / 2];
  const x1M = (min2x - origin2d[0]) / PX_PER_METER;
  const y1M = (min2y - origin2d[1]) / PX_PER_METER;
  const x2M = (max2x - origin2d[0]) / PX_PER_METER;
  const y2M = (max2y - origin2d[1]) / PX_PER_METER;

  const rooms: RoomFloor3D[] =
    rawRooms.length > 0
      ? rawRooms.map((r) => ({
          roomId: r.roomId,
          meta: r.meta,
          x1M: (r.x1 - origin2d[0]) / PX_PER_METER,
          y1M: (r.y1 - origin2d[1]) / PX_PER_METER,
          x2M: (r.x2 - origin2d[0]) / PX_PER_METER,
          y2M: (r.y2 - origin2d[1]) / PX_PER_METER,
        }))
      : [
          {
            roomId: 'salon',
            meta: RES_ROOM_META.salon,
            x1M: x1M + 0.14,
            y1M: y1M + 0.14,
            x2M: x2M - 0.14,
            y2M: y2M - 0.14,
          },
        ];

  const widthM = x2M - x1M;
  const depthM = y2M - y1M;

  const wallRegistry: WallInfo3D[] = [
    { id: 'wall-north', label: 'الجدار الشمالي', isPartition: false },
    { id: 'wall-east', label: 'الجدار الشرقي', isPartition: false },
    { id: 'wall-south', label: 'الجدار الجنوبي', isPartition: false },
    { id: 'wall-west', label: 'الجدار الغربي', isPartition: false },
  ];

  const wallSpecs: {
    id: string;
    label: string;
    a: Pt;
    b: Pt;
    thicknessM: number;
    isPartition: boolean;
    opening?: WallOpening3D;
  }[] = [
    {
      id: 'wall-north',
      label: 'الجدار الشمالي',
      a: [x1M, y1M],
      b: [x2M, y1M],
      thicknessM: 0.15,
      isPartition: false,
      opening:
        widthM >= 3.2
          ? {
              kind: 'window',
              t0: 0.56,
              t1: Math.min(0.84, 0.56 + 1.35 / widthM),
              zBottomM: 0.98,
              zTopM: Math.min(ceilingHeightM - 0.25, 2.2),
            }
          : undefined,
    },
    {
      id: 'wall-east',
      label: 'الجدار الشرقي',
      a: [x2M, y1M],
      b: [x2M, y2M],
      thicknessM: 0.15,
      isPartition: false,
      opening:
        depthM >= 2.8
          ? {
              kind: 'window',
              t0: 0.34,
              t1: Math.min(0.68, 0.34 + 1.2 / depthM),
              zBottomM: 0.98,
              zTopM: Math.min(ceilingHeightM - 0.25, 2.2),
            }
          : undefined,
    },
    {
      id: 'wall-south',
      label: 'الجدار الجنوبي',
      a: [x2M, y2M],
      b: [x1M, y2M],
      thicknessM: 0.15,
      isPartition: false,
      opening:
        widthM >= 3.0
          ? {
              kind: 'door',
              t0: 0.28,
              t1: Math.min(0.54, 0.28 + 0.95 / widthM),
              zBottomM: 0,
              zTopM: Math.min(ceilingHeightM - 0.2, 2.12),
            }
          : undefined,
    },
    {
      id: 'wall-west',
      label: 'الجدار الغربي',
      a: [x1M, y2M],
      b: [x1M, y1M],
      thicknessM: 0.15,
      isPartition: false,
    },
  ];

  // استخراج الجدران الفاصلة الداخلية بين الغرف إذا وُجدت غرف متعددة غير متراكبة كلياً
  const nonBoardRooms = rooms.filter((r) => r.roomId !== 'board' && r.roomId !== 'sub_board');
  const boardRoom = rooms.find((r) => r.roomId === 'board');

  if (boardRoom && nonBoardRooms.length > 0) {
    const partX = Math.min(
      x2M - 0.8,
      Math.max(x1M + 0.8, boardRoom.x2M + 0.08),
    );
    const id = 'part-board';
    wallRegistry.push({ id, label: 'فاصل لوحة التوزيع', isPartition: true });
    wallSpecs.push({
      id,
      label: 'فاصل لوحة التوزيع',
      a: [partX, y1M + 0.12],
      b: [partX, y2M - 0.12],
      thicknessM: 0.1,
      isPartition: true,
      opening: {
        kind: 'door',
        t0: 0.36,
        t1: Math.min(0.68, 0.36 + 0.9 / Math.max(1.2, depthM)),
        zBottomM: 0,
        zTopM: Math.min(ceilingHeightM - 0.22, 2.1),
      },
    });
  }

  // إضافة فاصل أفقي بين الغرف العلوية والسفلية إذا امتدت الغرف رأسياً بصفين واضحين
  if (nonBoardRooms.length >= 2) {
    const sortedY = [...nonBoardRooms].sort((a, b) => (a.y1M + a.y2M) / 2 - (b.y1M + b.y2M) / 2);
    for (let i = 0; i < sortedY.length - 1; i++) {
      const topR = sortedY[i];
      const botR = sortedY[i + 1];
      const gap = botR.y1M - topR.y2M;
      if (gap >= -0.35 && botR.y1M > y1M + 0.8 && topR.y2M < y2M - 0.8) {
        const splitY = (topR.y2M + botR.y1M) / 2;
        const startX = boardRoom ? Math.max(x1M + 0.2, boardRoom.x2M + 0.15) : x1M + 0.15;
        const endX = x2M - 0.15;
        const segLen = endX - startX;
        if (segLen > 1.4) {
          const id = `part-room-${i + 1}`;
          const label = `فاصل ${topR.meta.shortLabel} / ${botR.meta.shortLabel}`;
          wallRegistry.push({ id, label, isPartition: true });
          wallSpecs.push({
            id,
            label,
            a: [startX, splitY],
            b: [endX, splitY],
            thicknessM: 0.1,
            isPartition: true,
            opening: {
              kind: 'door',
              t0: 0.18,
              t1: Math.min(0.45, 0.18 + 0.88 / segLen),
              zBottomM: 0,
              zTopM: Math.min(ceilingHeightM - 0.22, 2.08),
            },
          });
          break;
        }
      }
    }
  }

  const walls: WallSegment3D[] = [];
  for (const w of wallSpecs) {
    walls.push(
      ...subdivideWallSegment(
        w.id,
        w.label,
        w.a,
        w.b,
        w.thicknessM,
        effectiveWallH,
        w.isPartition,
        w.opening,
      ),
    );
  }

  return {
    origin2d,
    boundsM: { x1: x1M, y1: y1M, x2: x2M, y2: y2M },
    rooms,
    walls,
    wallRegistry,
    ceilingHeightM,
  };
}

function getEndpointElevation(
  end: ResWire['a'],
  m: ResCompMap,
  heights: ZHeightSettings,
  ceilingHeightM: number,
  fallbackZ: number,
): number {
  if (Array.isArray(end)) return fallbackZ;
  const dot = end.indexOf('.');
  if (dot === -1) return fallbackZ;
  const comp = m.get(end.slice(0, dot));
  if (!comp) return fallbackZ;
  const baseZ = getComponentElevationM(comp, heights, ceilingHeightM);
  const tid = end.slice(dot + 1);
  // إزاحة طفيفة لأقطاب أعلى/أسفل العنصر في التمثيل المجسم
  if (tid.includes('IN') && (comp.t === 'mcb' || comp.t === 'rcd' || comp.t === 'main_breaker')) {
    return baseZ + 0.06;
  }
  if (tid.includes('OUT') && (comp.t === 'mcb' || comp.t === 'rcd' || comp.t === 'main_breaker')) {
    return Math.max(0.05, baseZ - 0.06);
  }
  if (tid === 'PE' && (comp.t === 'socket' || comp.t === 'water_heater' || comp.t === 'washer' || comp.t === 'oven')) {
    return Math.max(0.05, baseZ - 0.04);
  }
  return baseZ;
}

function isBoardComponent(c: ResComp | undefined): boolean {
  if (!c) return false;
  return (
    c.room === 'board' ||
    c.room === 'sub_board' ||
    c.t === 'supply' ||
    c.t === 'main_breaker' ||
    c.t === 'rcd' ||
    c.t === 'mcb' ||
    c.t === 'n_bar' ||
    c.t === 'pe_bar' ||
    c.t === 'teleruptor' ||
    c.t === 'timer_stair'
  );
}

/** تحويل مسار سلك 2D (من محرك الهندسة) إلى مسار 3D حقيقي داخل القنوات والجدران والسقف */
export function buildWire3DPath(
  wire: ResWire,
  wireIndex: number,
  m: ResCompMap,
  origin2d: Pt,
  heights: ZHeightSettings,
  ceilingHeightM: number,
): Wire3DPath {
  const pts2d = resWirePts(m, wire);
  const ceilRunZ = getConduitRunHeightM(ceilingHeightM);

  const compA = typeof wire.a === 'string' ? m.get(wire.a.split('.')[0]) : undefined;
  const compB = typeof wire.b === 'string' ? m.get(wire.b.split('.')[0]) : undefined;

  const zStartM = getEndpointElevation(wire.a, m, heights, ceilingHeightM, ceilRunZ);
  const zEndM = getEndpointElevation(wire.b, m, heights, ceilingHeightM, ceilRunZ);

  const bothInBoard = isBoardComponent(compA) && isBoardComponent(compB);
  const roleOffset =
    wire.role === 'L' ? 0.018 : wire.role === 'N' ? -0.018 : wire.role === 'PE' ? 0.036 : 0;

  let runZM: number;
  if (bothInBoard) {
    runZM = Math.max(zStartM, zEndM) + 0.06 + roleOffset * 0.4;
  } else if (heights.conduitDropMode === 'chase') {
    runZM = Math.min(ceilingHeightM - 0.16, Math.max(zStartM, zEndM, 2.25) + roleOffset);
  } else {
    runZM = Math.min(ceilingHeightM - 0.1, ceilRunZ + roleOffset);
  }

  // إزاحة أفقية دقيقة جداً حسب دور السلك حتى لا تنطبق الخطوط فوق بعضها
  const lateralShiftM =
    wire.role === 'L' ? -0.014 : wire.role === 'N' ? 0.014 : wire.role === 'PE' ? 0.028 : -0.028;

  const pStart2 = pts2d[0] ?? resTermPos(m, wire.a);
  const pEnd2 = pts2d[pts2d.length - 1] ?? resTermPos(m, wire.b);

  const start3: Pt3 = world2dToMeters(pStart2, origin2d, zStartM);
  const end3: Pt3 = world2dToMeters(pEnd2, origin2d, zEndM);

  const points: Pt3[] = [start3];

  if (Math.abs(runZM - zStartM) > 0.03) {
    points.push({ x: start3.x + lateralShiftM * 0.5, y: start3.y + lateralShiftM * 0.5, z: runZM });
  }

  for (let i = 0; i < pts2d.length; i++) {
    const p3 = world2dToMeters(pts2d[i], origin2d, runZM);
    p3.x += lateralShiftM;
    p3.y += lateralShiftM;
    const prev = points[points.length - 1];
    if (Math.hypot(p3.x - prev.x, p3.y - prev.y, p3.z - prev.z) > 0.01) {
      points.push(p3);
    }
  }

  if (Math.abs(runZM - zEndM) > 0.03) {
    points.push({ x: end3.x + lateralShiftM * 0.5, y: end3.y + lateralShiftM * 0.5, z: runZM });
  }
  points.push(end3);

  return {
    wireIndex,
    wire,
    points,
    zStartM,
    zEndM,
    runZM,
  };
}

export function buildAllWires3D(
  comps: readonly ResComp[],
  wires: readonly ResWire[],
  origin2d: Pt,
  heights: ZHeightSettings,
  ceilingHeightM: number,
): Wire3DPath[] {
  const m = resMapOf([...comps]);
  return wires.map((w, idx) => buildWire3DPath(w, idx, m, origin2d, heights, ceilingHeightM));
}
