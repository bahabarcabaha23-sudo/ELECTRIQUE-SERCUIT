import assert from 'node:assert/strict';
import test from 'node:test';
import { getApartmentPresetById } from '../../engine/residential/building';
import { resMapOf } from '../../engine/residential/geometry';
import type { ResComp } from '../../engine/residential/types';
import { ResidentialStore } from '../../residentialStore';
import {
  buildAllWires3D,
  buildWire3DPath,
  computeBuildingGeometry3D,
  DEFAULT_WALL_SETTINGS,
  DEFAULT_Z_HEIGHT_SETTINGS,
  getCameraForPreset,
  getComponentElevationM,
  metersToWorld2d,
  projectPoint3D,
  PX_PER_METER,
  unprojectFloorPoint,
  world2dToMeters,
} from './projection3d';

test('world2dToMeters and metersToWorld2d invert cleanly with 100px = 1m scale', () => {
  const origin: [number, number] = [500, 320];
  const p2d: [number, number] = [750, 220];
  const p3 = world2dToMeters(p2d, origin, 1.15);
  assert.equal(PX_PER_METER, 100);
  assert.equal(p3.x, 2.5);
  assert.equal(p3.y, -1);
  assert.equal(p3.z, 1.15);
  const back = metersToWorld2d(p3, origin);
  assert.deepEqual(back, p2d);
});

test('projectPoint3D shows true perspective foreshortening and unprojectFloorPoint is reversible', () => {
  const cam = getCameraForPreset('iso', 2.8);
  const vp = { width: 900, height: 600 };

  const nearPt = { x: 0, y: 2.2, z: 0.5 };
  const farPt = { x: 0, y: -2.2, z: 0.5 };
  const pNear = projectPoint3D(nearPt, cam, vp);
  const pFar = projectPoint3D(farPt, cam, vp);

  // نقطة أقرب للكاميرا يجب أن يكون مقياسها أكبر وأقرب عمقاً (depth أصغر)
  assert.ok(pNear.scale > pFar.scale, 'Perspective scaling must enlarge closer points');
  assert.ok(pNear.depth < pFar.depth, 'Closer point must have smaller depth');

  // قابلية العكس الكاملة لإسقاط نقطة على مستوى ارتفاع Z محدد
  const targetZ = 1.15;
  const worldPt = { x: 1.45, y: -0.82, z: targetZ };
  const projected = projectPoint3D(worldPt, cam, vp);
  const recovered = unprojectFloorPoint([projected.x, projected.y], targetZ, cam, vp);
  assert.ok(recovered !== null);
  assert.ok(Math.abs(recovered.x - worldPt.x) < 1e-4);
  assert.ok(Math.abs(recovered.y - worldPt.y) < 1e-4);
  assert.ok(Math.abs(recovered.z - targetZ) < 1e-4);
});

test('all five camera presets provide distinct valid viewpoints', () => {
  const iso = getCameraForPreset('iso');
  const top = getCameraForPreset('top');
  const front = getCameraForPreset('front');
  const side = getCameraForPreset('side');
  const free = getCameraForPreset('free');

  assert.ok(top.pitch > 1.5);
  assert.ok(front.pitch < 0.25 && Math.abs(front.yaw) < 1e-4);
  assert.ok(Math.abs(side.yaw - Math.PI / 2) < 1e-4);
  assert.ok(iso.perspective > 0.4 && free.perspective > 0.5);
});

test('Z-axis elevation defaults respect wet zones, ceiling height, and per-component overrides', () => {
  const drySwitch: ResComp = { id: 's1', t: 'switch_1way', x: 300, y: 200, r: 0 };
  const drySocket: ResComp = { id: 'p1', t: 'socket', x: 400, y: 200, r: 0, zone: 'dry' };
  const wetSocket: ResComp = { id: 'p2', t: 'socket', x: 500, y: 200, r: 0, zone: 'wet' };
  const ceilingLamp: ResComp = { id: 'h1', t: 'lamp', x: 600, y: 200, r: 0 };

  assert.equal(getComponentElevationM(drySwitch, DEFAULT_Z_HEIGHT_SETTINGS, 2.8), 1.15);
  assert.equal(getComponentElevationM(drySocket, DEFAULT_Z_HEIGHT_SETTINGS, 2.8), 0.3);
  assert.equal(getComponentElevationM(wetSocket, DEFAULT_Z_HEIGHT_SETTINGS, 2.8), 1.15);
  assert.equal(getComponentElevationM(ceilingLamp, DEFAULT_Z_HEIGHT_SETTINGS, 3.1), 3.04);

  const customHeights = {
    ...DEFAULT_Z_HEIGHT_SETTINGS,
    zOverrides: { s1: 1.45, h1: 9.9 },
  };
  assert.equal(getComponentElevationM(drySwitch, customHeights, 2.8), 1.45);
  // التجاوز العالي يتقيد بسقف الغرفة الأقصى
  assert.ok(getComponentElevationM(ceilingLamp, customHeights, 2.8) <= 2.77);
});

test('computeBuildingGeometry3D builds rooms, exterior walls with openings, partitions, and wall height ratio', () => {
  const apt = getApartmentPresetById('apt-f3-standard');
  const fullGeom = computeBuildingGeometry3D(apt.comps, {
    ...DEFAULT_WALL_SETTINGS,
    heightRatio: 1,
    ceilingHeightM: 2.8,
  });
  const lowGeom = computeBuildingGeometry3D(apt.comps, {
    ...DEFAULT_WALL_SETTINGS,
    heightRatio: 0.4,
    ceilingHeightM: 2.8,
  });

  assert.ok(fullGeom.rooms.length >= 4);
  assert.ok(fullGeom.walls.some((w) => w.opening?.kind === 'door'));
  assert.ok(fullGeom.walls.some((w) => w.opening?.kind === 'window'));
  assert.ok(fullGeom.walls.some((w) => w.isPartition));
  assert.ok(Math.abs(fullGeom.walls[0].heightM - 2.8) < 1e-4);
  assert.ok(Math.abs(lowGeom.walls[0].heightM - 1.12) < 1e-4);
});

test('buildWire3DPath connects component Z heights via vertical wall drops and ceiling/chase trunking', () => {
  const apt = getApartmentPresetById('apt-f3-standard');
  const geom = computeBuildingGeometry3D(apt.comps, DEFAULT_WALL_SETTINGS);
  const m = resMapOf(apt.comps);
  // سلك بين قاطع فرعي c6 (1.62m) ومصباح/قاطعة c9 (1.15m)
  const swWire = apt.wires.find((w) => w.a === 'c6.L_OUT' && w.b === 'c9.COM');
  assert.ok(swWire);
  const path = buildWire3DPath(swWire, 0, m, geom.origin2d, DEFAULT_Z_HEIGHT_SETTINGS, 2.8);
  assert.ok(path.points.length >= 4);
  assert.ok(path.runZM > 2.3);
  assert.ok(Math.abs(path.points[0].z - path.zStartM) < 0.05);
  assert.ok(Math.abs(path.points[path.points.length - 1].z - path.zEndM) < 0.05);

  const allPaths = buildAllWires3D(apt.comps, apt.wires, geom.origin2d, DEFAULT_Z_HEIGHT_SETTINGS, 2.8);
  assert.equal(allPaths.length, apt.wires.length);
});

test('ResidentialStore unifies 2D and 3D state, smart wall visibility, Z overrides, and live toggling', () => {
  const store = new ResidentialStore(false);
  store.selectApartmentPreset('apt-f3-standard');
  assert.equal(store.view3d.viewMode, '2d');

  store.setViewMode('dual');
  assert.equal(store.view3d.viewMode, 'dual');

  // التحديد والتشغيل يعملان على النموذج الموحد مباشرة
  store.select('c9', null);
  assert.equal(store.sel.comp, 'c9');
  const beforeLamp = store.analysis.compResults.c10?.active;
  assert.equal(beforeLamp, true);
  store.toggleComp('c9');
  assert.equal(store.analysis.compResults.c10?.active, false);

  // الجدران الذكية وتخصيص الارتفاع Z
  store.toggleHiddenWall('wall-south');
  assert.deepEqual(store.view3d.walls.hiddenWallIds, ['wall-south']);
  store.resetHiddenWalls();
  assert.deepEqual(store.view3d.walls.hiddenWallIds, []);

  store.setCompZOverride('c9', 1.35);
  const c9 = store.comps.find((c) => c.id === 'c9')!;
  assert.equal(getComponentElevationM(c9, store.view3d.heights, store.view3d.walls.ceilingHeightM), 1.35);
});
