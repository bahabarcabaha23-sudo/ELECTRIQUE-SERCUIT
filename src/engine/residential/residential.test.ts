import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeResidential } from './analyzer';
import { RES_CATALOG, RES_COMP_TYPES } from './catalog';
import {
  resMapOf,
  resResolveWireSnap,
  resTermPos,
  validatePhase1Topology,
} from './geometry';
import { evaluateResidentialLesson, RESIDENTIAL_LESSONS } from './lessons';
import { evaluateResidentialSafety } from './safetyRules';
import {
  computeResidentialBom,
  exportUnifilarSvgMarkup,
  formatTechnicalDossierText,
  generateUnifilarReport,
} from './unifilar';
import { parseResidentialSnapshot, ResidentialStore } from '../../residentialStore';

test('residential catalog defines valid unique terminals for every component type', () => {
  for (const t of RES_COMP_TYPES) {
    const spec = RES_CATALOG[t];
    assert.ok(spec.name.length > 0, `${t} must have a name`);
    assert.ok(spec.terminals.length >= 2, `${t} must have at least 2 terminals`);
    const ids = new Set(spec.terminals.map((term) => term.id));
    assert.equal(ids.size, spec.terminals.length, `${t} terminal IDs must be unique`);
  }
});

test('resTermPos rotates terminal coordinates accurately at 0, 90, 180, 270 degrees', () => {
  const m0 = resMapOf([{ id: 'c1', t: 'switch_1way', x: 200, y: 200, r: 0 }]);
  assert.deepEqual(resTermPos(m0, 'c1.COM'), [150, 200]);
  assert.deepEqual(resTermPos(m0, 'c1.L1'), [250, 200]);

  const m90 = resMapOf([{ id: 'c1', t: 'switch_1way', x: 200, y: 200, r: 90 }]);
  assert.deepEqual(resTermPos(m90, 'c1.COM'), [200, 150]);
  assert.deepEqual(resTermPos(m90, 'c1.L1'), [200, 250]);

  const m180 = resMapOf([{ id: 'c1', t: 'switch_1way', x: 200, y: 200, r: 180 }]);
  assert.deepEqual(resTermPos(m180, 'c1.COM'), [250, 200]);
  assert.deepEqual(resTermPos(m180, 'c1.L1'), [150, 200]);
});

test('resResolveWireSnap prioritizes terminals over wire nodes and grid', () => {
  const comps = [{ id: 's1', t: 'supply' as const, x: 150, y: 200, r: 0 }];
  const m = resMapOf(comps);
  // supply.L is at [200, 175]
  const hit = resResolveWireSnap(comps, [], m, [206, 178], 26);
  assert.equal(hit.kind, 'term');
  assert.equal(hit.end, 's1.L');
  assert.deepEqual(hit.pos, [200, 175]);

  const gridHit = resResolveWireSnap(comps, [], m, [512, 314], 26);
  assert.equal(gridHit.kind, 'grid');
  assert.deepEqual(gridHit.pos, [500, 325]);
});

test('validatePhase1Topology tracks loose terminals, dangling wires, and role mismatches', () => {
  const st = new ResidentialStore(false);
  const sId = st.addComp('supply', [150, 200]);
  const lId = st.addComp('lamp', [450, 200]);

  // Connect L wire correctly to supply.L -> lamp.L, and deliberately connect L to lamp.N to trigger role warning
  st.connectWire(`${sId}.L`, `${lId}.L`, 'L', 1.5);
  st.connectWire(`${sId}.N`, `${lId}.N`, 'L', 1.5);

  assert.equal(st.topology.hasSupply, true);
  assert.equal(st.topology.countsByRole.L, 2);
  assert.ok(st.topology.looseTerminals.includes(`${sId}.PE`));
  assert.ok(st.topology.looseTerminals.includes(`${lId}.PE`));
  assert.equal(st.topology.roleWarnings.length, 1);
  assert.equal(st.topology.readyForPhase2, false);

  // Fix wire role to N and connect PE properly
  st.setWireProps(1, { role: 'N' });
  st.connectWire(`${sId}.PE`, `${lId}.PE`, 'PE', 1.5);
  assert.equal(st.topology.roleWarnings.length, 0);
  assert.equal(st.topology.looseTerminals.length, 0);
  assert.equal(st.topology.readyForPhase2, true);
});

test('ResidentialStore supports starter sample, toggle, rotate, undo, and snapshot parsing', () => {
  const st = new ResidentialStore(false);
  st.loadStarterSample();
  assert.equal(st.comps.length, 6);
  assert.equal(st.wires.length, 9);
  assert.equal(st.topology.readyForPhase2, true);

  const sw = st.comps.find((c) => c.t === 'switch_1way')!;
  assert.equal(sw.on, false);
  st.toggleComp(sw.id);
  assert.equal(st.comps.find((c) => c.id === sw.id)!.on, true);

  assert.equal(st.undo(), true);
  assert.equal(st.comps.find((c) => c.id === sw.id)!.on, false);

  const serialized = JSON.stringify({ version: 1, comps: st.comps, wires: st.wires });
  const parsed = parseResidentialSnapshot(serialized);
  assert.ok(parsed);
  assert.equal(parsed.comps.length, 6);
  assert.equal(parseResidentialSnapshot('{"version":2}'), null);
});

test('Phase 2 analyzer and safetyRules evaluate healthy energized starter circuit at 100%', () => {
  const st = new ResidentialStore(false);
  st.loadStarterSample();
  assert.equal(st.analysis.status, 'open');
  assert.equal(st.analysis.totalPowerW, 0);
  assert.equal(st.safety.verdict, 'compliant');
  assert.equal(st.safety.scorePct, 100);
  assert.equal(st.safety.alerts.length, 0);

  const sw = st.comps.find((c) => c.t === 'switch_1way')!;
  st.toggleComp(sw.id);
  assert.equal(st.analysis.status, 'energized');
  assert.equal(st.analysis.totalPowerW, 60);
  assert.ok(Math.abs(st.analysis.totalCurrentA - 60 / 230) < 1e-4);
  assert.equal(st.analysis.compResults['rc5'].active, true);
  assert.equal(st.analysis.compResults['rc5'].voltageV, 230);
  assert.equal(st.safety.criticalCount, 0);
  assert.equal(st.safety.scorePct, 100);
});

test('Phase 2 detects switch wired on Neutral (SWITCH_ON_NEUTRAL) as critical safety hazard', () => {
  const st = new ResidentialStore(false);
  const s = st.addComp('supply', [100, 200]);
  const rcd = st.addComp('rcd', [250, 200]);
  const mcb = st.addComp('mcb', [400, 200]);
  st.setCompProp(mcb, { ratingA: 10 });
  const sw = st.addComp('switch_1way', [575, 250]); // toggle OFF initially
  const lamp = st.addComp('lamp', [750, 200]);

  st.connectWire(`${s}.L`, `${rcd}.L_IN`, 'L', 6);
  st.connectWire(`${s}.N`, `${rcd}.N_IN`, 'N', 6);
  st.connectWire(`${rcd}.L_OUT`, `${mcb}.L_IN`, 'L', 4);
  st.connectWire(`${rcd}.N_OUT`, `${mcb}.N_IN`, 'N', 4);
  // خطأ: الطور L مباشر إلى المصباح والحيادي N مقطوع عبر القاطعة!
  st.connectWire(`${mcb}.L_OUT`, `${lamp}.L`, 'L', 1.5);
  st.connectWire(`${mcb}.N_OUT`, `${sw}.COM`, 'N', 1.5);
  st.connectWire(`${sw}.L1`, `${lamp}.N`, 'N', 1.5);
  st.connectWire(`${s}.PE`, `${lamp}.PE`, 'PE', 1.5);

  const codes = st.safety.alerts.map((a) => a.code);
  assert.ok(codes.includes('SWITCH_ON_NEUTRAL'));
  assert.equal(st.analysis.compResults[lamp].liveDirectlyOnLoad, true);
  assert.equal(st.safety.verdict, 'danger');
});

test('Phase 2 trips MCB on L-N short and RCD on L-PE or N-PE faults', () => {
  // 1) L-N Short -> MCB trips
  const stLN = new ResidentialStore(false);
  const s1 = stLN.addComp('supply', [100, 200]);
  const rcd1 = stLN.addComp('rcd', [250, 200]);
  const mcb1 = stLN.addComp('mcb', [400, 200]);
  stLN.connectWire(`${s1}.L`, `${rcd1}.L_IN`, 'L', 6);
  stLN.connectWire(`${s1}.N`, `${rcd1}.N_IN`, 'N', 6);
  stLN.connectWire(`${rcd1}.L_OUT`, `${mcb1}.L_IN`, 'L', 4);
  stLN.connectWire(`${rcd1}.N_OUT`, `${mcb1}.N_IN`, 'N', 4);
  stLN.connectWire(`${mcb1}.L_OUT`, `${mcb1}.N_OUT`, 'L', 1.5);

  assert.equal(stLN.analysis.shortLN, true);
  assert.equal(stLN.analysis.compResults[mcb1].trippedBy, 'short');
  assert.ok(stLN.safety.alerts.some((a) => a.code === 'SHORT_LN' && a.enforcement === 'mandatory'));

  // 2) L-PE Earth fault -> RCD trips
  const stPE = new ResidentialStore(false);
  const s2 = stPE.addComp('supply', [100, 200]);
  const rcd2 = stPE.addComp('rcd', [250, 200]);
  stPE.connectWire(`${s2}.L`, `${rcd2}.L_IN`, 'L', 6);
  stPE.connectWire(`${s2}.N`, `${rcd2}.N_IN`, 'N', 6);
  stPE.connectWire(`${rcd2}.L_OUT`, `${s2}.PE`, 'L', 2.5);

  assert.equal(stPE.analysis.shortLPE, true);
  assert.equal(stPE.analysis.compResults[rcd2].trippedBy, 'earth_fault');
  assert.ok(stPE.safety.alerts.some((a) => a.code === 'SHORT_LPE'));

  // 3) N-PE link -> RCD trips with FAULT_NPE
  const stNPE = new ResidentialStore(false);
  const s3 = stNPE.addComp('supply', [100, 200]);
  const rcd3 = stNPE.addComp('rcd', [250, 200]);
  stNPE.connectWire(`${s3}.L`, `${rcd3}.L_IN`, 'L', 6);
  stNPE.connectWire(`${s3}.N`, `${rcd3}.N_IN`, 'N', 6);
  stNPE.connectWire(`${rcd3}.N_OUT`, `${s3}.PE`, 'N', 2.5);

  assert.equal(stNPE.analysis.faultNPE, true);
  assert.equal(stNPE.analysis.compResults[rcd3].trippedBy, 'earth_fault');
  assert.ok(stNPE.safety.alerts.some((a) => a.code === 'FAULT_NPE'));
});

test('Phase 2 isolates conductors inside a conduit while flagging mixed roles inside a junction box', () => {
  // Multi-conductor conduit keeps L and N isolated from each other while feeding lamp
  const stCond = new ResidentialStore(false);
  const s = stCond.addComp('supply', [100, 200]);
  const rcd = stCond.addComp('rcd', [250, 200]);
  const mcb = stCond.addComp('mcb', [400, 200]);
  stCond.setCompProp(mcb, { ratingA: 10 });
  const cond = stCond.addComp('conduit', [575, 200]);
  const lamp = stCond.addComp('lamp', [750, 200]);

  stCond.connectWire(`${s}.L`, `${rcd}.L_IN`, 'L', 6);
  stCond.connectWire(`${s}.N`, `${rcd}.N_IN`, 'N', 6);
  stCond.connectWire(`${rcd}.L_OUT`, `${mcb}.L_IN`, 'L', 4);
  stCond.connectWire(`${rcd}.N_OUT`, `${mcb}.N_IN`, 'N', 4);
  stCond.connectWire(`${mcb}.L_OUT`, `${cond}.A`, 'L', 1.5);
  stCond.connectWire(`${mcb}.N_OUT`, `${cond}.A`, 'N', 1.5);
  stCond.connectWire(`${cond}.B`, `${lamp}.L`, 'L', 1.5);
  stCond.connectWire(`${cond}.B`, `${lamp}.N`, 'N', 1.5);
  stCond.connectWire(`${s}.PE`, `${lamp}.PE`, 'PE', 1.5);

  assert.equal(stCond.analysis.shortLN, false);
  assert.equal(stCond.analysis.compResults[lamp].active, true);
  assert.equal(stCond.safety.criticalCount, 0);

  // Mixing L and N inside junction box causes JUNCTION_MIX + SHORT_LN
  const stJB = new ResidentialStore(false);
  const sJ = stJB.addComp('supply', [100, 200]);
  const jb = stJB.addComp('junction_box', [300, 200]);
  stJB.connectWire(`${sJ}.L`, `${jb}.T1`, 'L', 1.5);
  stJB.connectWire(`${sJ}.N`, `${jb}.T2`, 'N', 1.5);
  assert.equal(stJB.analysis.junctionMixFaults.length, 1);
  assert.ok(stJB.safety.alerts.some((a) => a.code === 'JUNCTION_MIX'));
});

test('Phase 2 enforces socket wire gauge (>=2.5mm²), PE earthing, breaker-wire compatibility, wet zone, and overload trip', () => {
  const st = new ResidentialStore(false);
  const s = st.addComp('supply', [100, 200]);
  const rcd = st.addComp('rcd', [250, 200]);
  const mcb = st.addComp('mcb', [400, 200]);
  st.setCompProp(mcb, { ratingA: 20 }); // 20A on 1.5mm² -> BREAKER_EXCEEDS_WIRE_GAUGE
  const sock = st.addComp('socket', [600, 200]);
  st.setCompProp(sock, { powerW: 3500, zone: 'bathroom' }); // bathroom socket, no PE, 1.5mm²

  st.connectWire(`${s}.L`, `${rcd}.L_IN`, 'L', 6);
  st.connectWire(`${s}.N`, `${rcd}.N_IN`, 'N', 6);
  st.connectWire(`${rcd}.L_OUT`, `${mcb}.L_IN`, 'L', 4);
  st.connectWire(`${rcd}.N_OUT`, `${mcb}.N_IN`, 'N', 4);
  st.connectWire(`${mcb}.L_OUT`, `${sock}.L`, 'L', 1.5);
  st.connectWire(`${mcb}.N_OUT`, `${sock}.N`, 'N', 1.5);

  const codes = st.safety.alerts.map((a) => a.code);
  assert.ok(codes.includes('MISSING_PE_SOCKET'));
  assert.ok(!codes.includes('WET_ZONE_NO_PE')); // deduplicated on socket
  assert.ok(codes.includes('BATHROOM_SOCKET_ZONE'));
  assert.ok(codes.includes('UNDERSIZED_SOCKET_WIRE'));
  assert.ok(codes.includes('BREAKER_EXCEEDS_WIRE_GAUGE'));

  // Now fix gauge to 2.5mm², connect PE, set rating to 10A with 3500W load -> selective overload trip on MCB (not RCD)
  st.setWireProps(4, { gauge: 2.5 });
  st.setWireProps(5, { gauge: 2.5 });
  st.connectWire(`${s}.PE`, `${sock}.PE`, 'PE', 2.5);
  st.setCompProp(mcb, { ratingA: 10 });

  assert.equal(st.analysis.compResults[mcb].trippedBy, 'overload');
  assert.equal(st.analysis.compResults[rcd].trippedBy, 'none');
  assert.ok(st.safety.alerts.some((a) => a.code === 'OVERLOAD_TRIP'));
});

test('Phase 3 lessons start incomplete and every referenceSolution passes with zero alerts', () => {
  assert.equal(RESIDENTIAL_LESSONS.length, 8);
  const ids = new Set(RESIDENTIAL_LESSONS.map((l) => l.id));
  assert.equal(ids.size, RESIDENTIAL_LESSONS.length);

  for (const lesson of RESIDENTIAL_LESSONS) {
    // 1) Starter must NOT pass automatically
    const starterAnalysis = analyzeResidential(lesson.starter.comps, lesson.starter.wires);
    const starterSafety = evaluateResidentialSafety(lesson.starter.comps, lesson.starter.wires, starterAnalysis);
    const starterEval = evaluateResidentialLesson(
      lesson.id,
      lesson.starter.comps,
      lesson.starter.wires,
      starterAnalysis,
      starterSafety,
    );
    assert.equal(starterEval.passed, false, `${lesson.id} starter must not pass`);

    // 2) Reference solution must pass every checklist item cleanly
    const solAnalysis = analyzeResidential(lesson.referenceSolution.comps, lesson.referenceSolution.wires);
    const solSafety = evaluateResidentialSafety(
      lesson.referenceSolution.comps,
      lesson.referenceSolution.wires,
      solAnalysis,
    );
    const solEval = evaluateResidentialLesson(
      lesson.id,
      lesson.referenceSolution.comps,
      lesson.referenceSolution.wires,
      solAnalysis,
      solSafety,
    );
    assert.equal(
      solSafety.criticalCount,
      0,
      `${lesson.id} referenceSolution critical alerts: ${JSON.stringify(solSafety.alerts)}`,
    );
    assert.equal(
      solSafety.warningCount,
      0,
      `${lesson.id} referenceSolution warning alerts: ${JSON.stringify(solSafety.alerts)}`,
    );
    assert.equal(
      solEval.passed,
      true,
      `${lesson.id} referenceSolution failed checklist: ${JSON.stringify(solEval.checklist)}`,
    );
    assert.ok(solEval.checklist.every((item) => item.ok), `${lesson.id} all checklist items must be true`);
  }
});

test('Phase 3 Lesson 2 Va-et-Vient rejects bypassed direct lamp feed even when lamp turns on', () => {
  const st = new ResidentialStore(false);
  st.selectLesson('res-l2-two-way');
  // Bypass S1/S2 directly from Q1.L_OUT to H1.L
  st.connectWire('rc3.L_OUT', 'rc6.L', 'L', 1.5);
  st.connectWire('rc3.N_OUT', 'rc6.N', 'N', 1.5);
  st.connectWire('rc7.PE4', 'rc6.PE', 'PE', 1.5);

  assert.equal(st.analysis.compResults['rc6']?.active, true);
  assert.ok(st.lessonEval);
  assert.equal(st.lessonEval.passed, false);
  const vav = st.lessonEval.checklist.find((i) => i.id === 'vaetvient');
  assert.equal(vav?.ok, false);
});

test('Phase 3 ResidentialStore manages lesson progress, hints, reset, and preserves free draft', () => {
  const st = new ResidentialStore(false);
  const freeLampId = st.addComp('lamp', [300, 300]);
  assert.equal(st.resMode, 'free');
  assert.equal(st.comps.length, 1);

  // Switch to lessons -> loads starter, hides free draft safely
  st.setResMode('lessons');
  assert.equal(st.resMode, 'lessons');
  assert.equal(st.activeLessonId, 'res-l1-lighting');
  assert.equal(st.lessonEval?.passed, false);
  assert.equal(st.completedLessonIds.length, 0);

  // Reveal hints
  st.revealNextHint();
  assert.equal(st.lessonHintIndex, 1);

  // Solve lesson via reference solution -> marks completed
  st.loadLessonReferenceSolution();
  assert.equal(st.lessonEval?.passed, true);
  assert.deepEqual(st.completedLessonIds, ['res-l1-lighting']);

  // Reset returns to incomplete starter and allows undo
  st.resetActiveLesson();
  assert.equal(st.lessonEval?.passed, false);
  assert.equal(st.lessonHintIndex, 0);
  assert.equal(st.undo(), true);
  assert.equal(st.lessonEval?.passed, true);

  // Switch to Lesson 4 -> distribution starter loads cleanly
  st.selectLesson('res-l4-distribution');
  assert.equal(st.activeLessonId, 'res-l4-distribution');
  assert.equal(st.lessonEval?.passed, false);

  // Switch back to Free Mode -> free draft restored untouched
  st.setResMode('free');
  assert.equal(st.resMode, 'free');
  assert.equal(st.lessonEval, null);
  assert.equal(st.comps.length, 1);
  assert.equal(st.comps[0].id, freeLampId);
});

import {
  analyzeBuildingRiser,
  APARTMENT_PRESETS,
  computeDiversityFactor,
  computeRoomSchedule,
  DEFAULT_RISER_CONFIG,
  getWireRoomFootprint,
} from './building';

test('Phase 4 apartment presets: F3 standard & sub-panel pass cleanly, fault lab catches 3 defects', () => {
  assert.equal(APARTMENT_PRESETS.length, 3);

  const f3 = APARTMENT_PRESETS.find((p) => p.id === 'apt-f3-standard')!;
  const f3Analysis = analyzeResidential(f3.comps, f3.wires);
  const f3Safety = evaluateResidentialSafety(f3.comps, f3.wires, f3Analysis);
  assert.equal(f3Safety.criticalCount, 0, JSON.stringify(f3Safety.alerts));
  assert.equal(f3Safety.warningCount, 0, JSON.stringify(f3Safety.alerts));
  assert.equal(f3Safety.scorePct, 100);
  assert.equal(f3Analysis.totalPowerW, 2660);

  const f3Rooms = computeRoomSchedule(f3.comps, f3Analysis, f3Safety);
  assert.ok(f3Rooms.some((r) => r.roomId === 'salon' && r.activePowerW === 100 && r.allEarthed));
  assert.ok(f3Rooms.some((r) => r.roomId === 'corridor' && r.activePowerW === 60 && r.allEarthed));
  assert.ok(f3Rooms.some((r) => r.roomId === 'kitchen' && r.activePowerW === 2000 && r.allEarthed));
  assert.ok(f3Rooms.some((r) => r.roomId === 'bedroom' && r.activePowerW === 500 && r.allEarthed));

  const sub = APARTMENT_PRESETS.find((p) => p.id === 'apt-subpanel')!;
  const subAnalysis = analyzeResidential(sub.comps, sub.wires);
  const subSafety = evaluateResidentialSafety(sub.comps, sub.wires, subAnalysis);
  assert.equal(subSafety.criticalCount, 0, JSON.stringify(subSafety.alerts));
  assert.equal(subSafety.warningCount, 0, JSON.stringify(subSafety.alerts));
  assert.equal(subAnalysis.totalPowerW, 3600);
  const subRooms = computeRoomSchedule(sub.comps, subAnalysis, subSafety);
  assert.ok(subRooms.some((r) => r.roomId === 'sub_board'));

  const faultLab = APARTMENT_PRESETS.find((p) => p.id === 'apt-fault-lab')!;
  const flAnalysis = analyzeResidential(faultLab.comps, faultLab.wires);
  const flSafety = evaluateResidentialSafety(faultLab.comps, faultLab.wires, flAnalysis);
  const flCodes = flSafety.alerts.map((a) => a.code);
  assert.ok(flCodes.includes('SWITCH_ON_NEUTRAL'));
  assert.ok(flCodes.includes('MISSING_PE_SOCKET'));
  assert.ok(flCodes.includes('UNDERSIZED_SOCKET_WIRE'));
  assert.ok(flCodes.includes('OVERLOAD_TRIP'));
  assert.equal(flSafety.verdict, 'danger');

  const footprints = getWireRoomFootprint(f3.comps);
  assert.ok(footprints.length >= 5);
});

test('Phase 4 diversity factor and building riser analysis check selectivity and overload', () => {
  assert.equal(computeDiversityFactor(1), 1.0);
  assert.equal(computeDiversityFactor(4), 0.9);
  assert.equal(computeDiversityFactor(8), 0.78);
  assert.equal(computeDiversityFactor(12), 0.63);
  assert.equal(computeDiversityFactor(20), 0.46);

  const f3 = APARTMENT_PRESETS[0];
  const f3Analysis = analyzeResidential(f3.comps, f3.wires);
  const f3Safety = evaluateResidentialSafety(f3.comps, f3.wires, f3Analysis);

  const compliantRiser = analyzeBuildingRiser(DEFAULT_RISER_CONFIG, f3.comps, f3Analysis, f3Safety);
  assert.equal(compliantRiser.totalApartments, 8);
  assert.equal(compliantRiser.verdict, 'compliant');
  assert.ok(compliantRiser.voltageDropPct <= 2.0);
  assert.ok(compliantRiser.recommendedRiserGaugeMm2 >= 35);

  const undersizedRiser = analyzeBuildingRiser(
    { ...DEFAULT_RISER_CONFIG, floors: 6, aptsPerFloor: 4, buildingMainBreakerA: 63 },
    f3.comps,
    f3Analysis,
    f3Safety,
  );
  assert.equal(undersizedRiser.totalApartments, 24);
  assert.equal(undersizedRiser.verdict, 'danger');
  assert.ok(undersizedRiser.auditNotes.some((n) => n.id === 'riser_overload'));
});

test('Phase 4 ResidentialStore manages building presets, room props, riser config, and draft switching', () => {
  const st = new ResidentialStore(false);
  const freeLampId = st.addComp('lamp', [250, 250]);

  st.setResMode('building');
  assert.equal(st.resMode, 'building');
  assert.equal(st.activeApartmentPresetId, 'apt-f3-standard');
  assert.equal(st.roomSchedule.length, 5);
  assert.equal(st.riserAnalysis.verdict, 'compliant');

  st.selectApartmentPreset('apt-subpanel');
  assert.equal(st.activeApartmentPresetId, 'apt-subpanel');
  assert.equal(st.analysis.totalPowerW, 3600);

  st.setBuildingView('riser');
  assert.equal(st.buildingView, 'riser');
  st.setRiserConfig({ floors: 6, buildingMainBreakerA: 63 });
  assert.equal(st.riserAnalysis.verdict, 'danger');

  // Edit room attribute on a component
  const firstLamp = st.comps.find((c) => c.t === 'lamp')!;
  st.setCompProp(firstLamp.id, { room: 'bedroom' });
  assert.equal(st.comps.find((c) => c.id === firstLamp.id)?.room, 'bedroom');

  // Switch to lessons and back to free -> restores free draft cleanly
  st.setResMode('lessons');
  assert.equal(st.resMode, 'lessons');
  st.setResMode('free');
  assert.equal(st.resMode, 'free');
  assert.equal(st.comps.length, 1);
  assert.equal(st.comps[0].id, freeLampId);
});

import {
  buildExamSummary,
  buildResidentialReport,
  formatReportAsText,
  gradeExamTask,
  RESIDENTIAL_EXAM_TASKS,
} from './exam';

test('Phase 5 practical exam tasks fail on starter and score 20/20 across all reference solutions', () => {
  assert.equal(RESIDENTIAL_EXAM_TASKS.length, 3);
  const submissions: Record<string, ReturnType<typeof gradeExamTask>> = {};

  for (const task of RESIDENTIAL_EXAM_TASKS) {
    const startA = analyzeResidential(task.starter.comps, task.starter.wires);
    const startS = evaluateResidentialSafety(task.starter.comps, task.starter.wires, startA);
    const startSub = gradeExamTask(task.id, task.starter.comps, task.starter.wires, startA, startS);
    assert.equal(startSub.passed, false, `${task.id} starter must not pass`);

    const solA = analyzeResidential(task.referenceSolution.comps, task.referenceSolution.wires);
    const solS = evaluateResidentialSafety(task.referenceSolution.comps, task.referenceSolution.wires, solA);
    const solSub = gradeExamTask(
      task.id,
      task.referenceSolution.comps,
      task.referenceSolution.wires,
      solA,
      solS,
    );
    assert.equal(solSub.passed, true, `${task.id} solution failed: ${JSON.stringify(solSub.criteria)}`);
    assert.equal(solSub.pointsEarned, task.maxPoints, `${task.id} solution did not earn maxPoints`);
    submissions[task.id] = solSub;
  }

  const summary = buildExamSummary(submissions);
  assert.equal(summary.scoreOutOf20, 20);
  assert.equal(summary.maxScore, 20);
  assert.equal(summary.passed, true);
  assert.equal(summary.submittedCount, 3);
});

test('Phase 5 ResidentialStore manages guided/practice modes, exam lock/submit, best score, and final report', () => {
  const st = new ResidentialStore(false);
  const freeLampId = st.addComp('lamp', [200, 200]);

  // Guided vs Practice mode toggle
  assert.equal(st.learningMode, 'guided');
  st.setResMode('lessons');
  st.revealNextHint();
  assert.equal(st.lessonHintIndex, 1);
  st.setLearningMode('practice');
  assert.equal(st.learningMode, 'practice');
  assert.equal(st.lessonHintIndex, 0);

  // Enter Exam mode -> Task 2 starts with faults, error highlights hidden until submit
  st.setResMode('exam');
  st.selectExamTask('res-ex-2');
  assert.equal(st.resMode, 'exam');
  assert.equal(st.errorIds.length, 0);
  assert.equal(st.errorWireIndices.length, 0);

  // Submit incomplete Task 2 -> reveals faults and records partial score
  const badSub = st.submitActiveExamTask();
  assert.equal(badSub.passed, false);
  assert.ok(st.errorIds.length > 0);
  assert.equal(st.bestExamScore, badSub.pointsEarned);

  // Reset Task 2 -> hides highlights and clears submission
  st.resetActiveExamTask();
  assert.equal(st.examSubmissions['res-ex-2'], undefined);
  assert.equal(st.errorIds.length, 0);

  // Fix Task 2 directly on store -> resubmit passes 7/7
  const mcb = st.comps.find((c) => c.t === 'mcb')!;
  const sock = st.comps.find((c) => c.t === 'socket')!;
  const peBar = st.comps.find((c) => c.t === 'pe_bar')!;
  st.setCompProp(mcb.id, { ratingA: 20 });
  const lWireIdx = st.wires.findIndex((w) => w.b === `${sock.id}.L`);
  const nWireIdx = st.wires.findIndex((w) => w.b === `${sock.id}.N`);
  st.setWireProps(lWireIdx, { gauge: 2.5 });
  st.setWireProps(nWireIdx, { gauge: 2.5 });
  st.connectWire(`${peBar.id}.PE4`, `${sock.id}.PE`, 'PE', 2.5);

  const fixedSub = st.submitActiveExamTask();
  assert.equal(fixedSub.passed, true);
  assert.equal(fixedSub.pointsEarned, 7);
  assert.equal(st.bestExamScore, 7);

  // Build competency report and format as plain text
  st.setReportModalOpen(true);
  assert.equal(st.reportModalOpen, true);
  const report = st.getCompetencyReport();
  assert.equal(report.examSummary.scoreOutOf20, 7);
  const text = formatReportAsText(report);
  assert.ok(text.includes('7 / 20'));

  // Start new exam clears submissions & closes modal, switching back to free restores draft
  st.startNewExam();
  assert.equal(st.reportModalOpen, false);
  assert.equal(st.examSummary.submittedCount, 0);
  st.setResMode('free');
  assert.equal(st.comps.length, 1);
  assert.equal(st.comps[0].id, freeLampId);
});

import {
  exportProjectJson,
  parseImportedProjectJson,
  runCommissioningSuite,
} from './commissioning';

test('Phase 6 commissioning suite verifies healthy circuit vs faulted apartment diagnostics', () => {
  const f3 = APARTMENT_PRESETS.find((p) => p.id === 'apt-f3-standard')!;
  const f3A = analyzeResidential(f3.comps, f3.wires);
  const f3S = evaluateResidentialSafety(f3.comps, f3.wires, f3A);

  const preTest = runCommissioningSuite(f3.comps, f3.wires, f3A, f3S, []);
  assert.equal(preTest.overallStatus, 'incomplete');
  assert.equal(preTest.insulation.status, 'pass');
  assert.ok(preTest.earthContinuity.every((e) => e.status === 'pass' && (e.resistanceOhm ?? 99) <= 2));

  const rcdId = f3.comps.find((c) => c.t === 'rcd')!.id;
  const postTest = runCommissioningSuite(f3.comps, f3.wires, f3A, f3S, [rcdId]);
  assert.equal(postTest.overallStatus, 'ready');
  assert.equal(postTest.readyPct, 100);
  assert.equal(postTest.ddrTests[0].tripTimeMs, 22);

  const faultLab = APARTMENT_PRESETS.find((p) => p.id === 'apt-fault-lab')!;
  const flA = analyzeResidential(faultLab.comps, faultLab.wires);
  const flS = evaluateResidentialSafety(faultLab.comps, faultLab.wires, flA);
  const faultComm = runCommissioningSuite(faultLab.comps, faultLab.wires, flA, flS, []);
  assert.equal(faultComm.overallStatus, 'failed');
  assert.ok(faultComm.earthContinuity.some((e) => e.status === 'fail' && e.resistanceOhm === null));
  assert.ok(faultComm.vatReadings.some((v) => v.status === 'fail'));
});

test('Phase 6 ResidentialStore manages commissioning tests, saved projects, JSON export/import, and draft safety', () => {
  const st = new ResidentialStore(false);
  st.loadStarterSample();
  assert.equal(st.comps.length, 6);

  // Entering commissioning keeps the current free board live and allows DDR Test pulse
  st.setResMode('commissioning');
  assert.equal(st.resMode, 'commissioning');
  assert.equal(st.comps.length, 6);
  assert.equal(st.commissioning.overallStatus, 'incomplete');

  st.testRcdTrip();
  assert.equal(st.commissioning.overallStatus, 'ready');
  assert.equal(st.commissioning.readyPct, 100);

  // Save project, export/import JSON, load, and delete
  const saved = st.saveCurrentProject('إنارة الصالون المحمية');
  assert.equal(st.savedProjects.length, 1);
  const json = exportProjectJson(saved);
  const parsed = parseImportedProjectJson(json);
  assert.ok(parsed);
  assert.equal(parsed.name, 'إنارة الصالون المحمية');
  assert.equal(parsed.comps.length, 6);

  st.clear();
  assert.equal(st.comps.length, 0);
  assert.equal(st.loadSavedProject(saved.id), true);
  assert.equal(st.comps.length, 6);
  assert.equal(st.resMode, 'free');

  // Switching Free -> Commissioning -> Lessons -> Free preserves Free board
  st.setResMode('commissioning');
  st.setResMode('lessons');
  assert.equal(st.resMode, 'lessons');
  st.setResMode('free');
  assert.equal(st.comps.length, 6);

  st.deleteSavedProject(saved.id);
  assert.equal(st.savedProjects.length, 0);
});

test('Phase 7 switch_intermediate, teleruptor, and timer_stair enforce coil neutral and multi-point switching', () => {
  // 1) Teleruptor missing coil Neutral A2 fails to close contact and triggers MISSING_RELAY_NEUTRAL
  const l7 = RESIDENTIAL_LESSONS.find((l) => l.id === 'res-l7-teleruptor')!;
  const noNeutralWires = l7.referenceSolution.wires.filter((w) => w.b !== 'rc6.A2' && w.a !== 'rc6.A2');
  const pressedComps = l7.referenceSolution.comps.map((c) =>
    c.id === 'rc4' ? { ...c, on: true } : c,
  );
  const aNoN = analyzeResidential(pressedComps, noNeutralWires);
  assert.equal(aNoN.compResults['rc6'].active, false);
  assert.equal(aNoN.compResults['rc7'].active, false);
  const sNoN = evaluateResidentialSafety(pressedComps, noNeutralWires, aNoN);
  assert.ok(sNoN.alerts.some((a) => a.code === 'MISSING_RELAY_NEUTRAL'));

  // With A2 wired, pressing BP1 energizes both staircase lamps
  const aWithN = analyzeResidential(pressedComps, l7.referenceSolution.wires);
  assert.equal(aWithN.compResults['rc6'].active, true);
  assert.equal(aWithN.compResults['rc7'].active, true);
  assert.equal(aWithN.compResults['rc8'].active, true);

  // 2) Staircase timer requires permanent L_IN + N + push_button trigger
  const timerComps = [
    { id: 's', t: 'supply' as const, x: 100, y: 200, r: 0 },
    { id: 'r', t: 'rcd' as const, x: 225, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30 as const },
    { id: 'q', t: 'mcb' as const, x: 350, y: 200, r: 0, on: true, ratingA: 10 },
    { id: 'bp', t: 'push_button' as const, x: 475, y: 125, r: 0, on: true },
    { id: 'tm', t: 'timer_stair' as const, x: 650, y: 200, r: 0, on: false, delayMin: 3 },
    { id: 'h', t: 'lamp' as const, x: 850, y: 200, r: 0, powerW: 60 },
    { id: 'pe', t: 'pe_bar' as const, x: 350, y: 350, r: 0 },
  ];
  const timerWires = [
    { id: 'w1', a: 's.L', b: 'r.L_IN', role: 'L' as const, gauge: 6 as const },
    { id: 'w2', a: 's.N', b: 'r.N_IN', role: 'N' as const, gauge: 6 as const },
    { id: 'w3', a: 'r.L_OUT', b: 'q.L_IN', role: 'L' as const, gauge: 4 as const },
    { id: 'w4', a: 'r.N_OUT', b: 'q.N_IN', role: 'N' as const, gauge: 4 as const },
    { id: 'w5', a: 'q.L_OUT', b: 'bp.COM', role: 'L' as const, gauge: 1.5 as const },
    { id: 'w6', a: 'bp.BP', b: 'tm.BP', role: 'SW' as const, gauge: 1.5 as const },
    { id: 'w7', a: 'q.N_OUT', b: 'tm.N', role: 'N' as const, gauge: 1.5 as const },
    { id: 'w8', a: 'q.L_OUT', b: 'tm.L_IN', role: 'L' as const, gauge: 1.5 as const },
    { id: 'w9', a: 'tm.L_OUT', b: 'h.L', role: 'SW' as const, gauge: 1.5 as const },
    { id: 'w10', a: 'q.N_OUT', b: 'h.N', role: 'N' as const, gauge: 1.5 as const },
    { id: 'w11', a: 's.PE', b: 'pe.PE1', role: 'PE' as const, gauge: 6 as const },
    { id: 'w12', a: 'pe.PE4', b: 'h.PE', role: 'PE' as const, gauge: 1.5 as const },
  ];
  const tmA = analyzeResidential(timerComps, timerWires);
  assert.equal(tmA.compResults['tm'].active, true);
  assert.equal(tmA.compResults['h'].active, true);
});

test('Phase 7 specialized loads enforce 6mm²/32A oven rule, PE earthing, and store delayMin updates', () => {
  // Undersized 2.5mm² wire on 5500W oven triggers UNDERSIZED_OVEN_WIRE
  const l8 = RESIDENTIAL_LESSONS.find((l) => l.id === 'res-l8-specialized-heavy')!;
  const badWires = l8.referenceSolution.wires.map((w) =>
    w.id === 'rw14' ? { ...w, gauge: 2.5 as const } : w,
  );
  const badA = analyzeResidential(l8.referenceSolution.comps, badWires);
  const badS = evaluateResidentialSafety(l8.referenceSolution.comps, badWires, badA);
  assert.ok(badS.alerts.some((a) => a.code === 'UNDERSIZED_OVEN_WIRE'));

  // Room schedule & commissioning recognize water_heater and oven properly
  const goodA = analyzeResidential(l8.referenceSolution.comps, l8.referenceSolution.wires);
  const goodS = evaluateResidentialSafety(l8.referenceSolution.comps, l8.referenceSolution.wires, goodA);
  assert.equal(goodS.criticalCount, 0);
  assert.equal(goodS.warningCount, 0);
  assert.equal(goodA.totalPowerW, 7500);

  const st = new ResidentialStore(false);
  const tid = st.addComp('timer_stair', [300, 200]);
  st.setCompProp(tid, { delayMin: 5 });
  assert.equal(st.comps.find((c) => c.id === tid)?.delayMin, 5);
  st.toggleComp(tid);
  assert.equal(st.comps.find((c) => c.id === tid)?.on, true);
});

test('Phase 8 generateUnifilarReport builds branch tree, DIN sizing, BOM, and detects unprotected loads', () => {
  // 1) F3 standard apartment via store
  const st = new ResidentialStore(false);
  st.selectApartmentPreset('apt-f3-standard');
  st.setResMode('dossier');
  const uni = st.unifilar;
  assert.equal(uni.hasSupply, true);
  assert.equal(uni.verdict, 'ok');
  assert.equal(uni.branchCount, 3);
  assert.equal(uni.unprotectedLoads.length, 0);
  assert.ok(uni.bom.totalDinModules >= 9); // 4 (AGCP) + 2 (DDR) + 3*1 (MCB) = 9 DIN
  assert.ok(uni.bom.recommendedEnclosureModules >= 12); // >= ceil(9*1.2)=11 -> 12
  assert.ok(uni.bom.totalCableMeters > 0);

  // Verify Lesson 8 specialized branches (20A water heater + 32A 6mm² oven)
  const l8 = RESIDENTIAL_LESSONS.find((l) => l.id === 'res-l8-specialized-heavy')!;
  const a8 = analyzeResidential(l8.referenceSolution.comps, l8.referenceSolution.wires);
  const s8 = evaluateResidentialSafety(l8.referenceSolution.comps, l8.referenceSolution.wires, a8);
  const u8 = generateUnifilarReport(l8.referenceSolution.comps, l8.referenceSolution.wires, a8, s8);
  assert.equal(u8.branchCount, 2);
  const allBranches = u8.rcdGroups.flatMap((g) => g.branches);
  const ovenBranch = allBranches.find((b) => b.loads.some((l) => l.compType === 'oven'));
  assert.ok(ovenBranch);
  assert.equal(ovenBranch!.ratingA, 32);
  assert.equal(ovenBranch!.conductorSpec, '3G6mm²');

  // Verify SVG & Dossier text exports
  const svg = exportUnifilarSvgMarkup(u8);
  assert.ok(svg.startsWith('<svg') && svg.includes('3G6mm²'));
  const txt = formatTechnicalDossierText(u8, s8);
  assert.ok(txt.includes('DIN') && txt.includes('3G6mm²'));

  // 2) Load connected directly without MCB is flagged as unprotected
  const directComps = [
    { id: 's', t: 'supply' as const, x: 100, y: 200, r: 0 },
    { id: 'h', t: 'lamp' as const, x: 400, y: 200, r: 0, powerW: 60 },
  ];
  const directWires = [
    { id: 'w1', a: 's.L', b: 'h.L', role: 'L' as const, gauge: 1.5 as const },
    { id: 'w2', a: 's.N', b: 'h.N', role: 'N' as const, gauge: 1.5 as const },
  ];
  const aDir = analyzeResidential(directComps, directWires);
  const sDir = evaluateResidentialSafety(directComps, directWires, aDir);
  const uDir = generateUnifilarReport(directComps, directWires, aDir, sDir);
  assert.equal(uDir.unprotectedLoads.length, 1);
  assert.equal(uDir.verdict, 'fault');

  const emptyBom = computeResidentialBom([], []);
  assert.equal(emptyBom.recommendedEnclosureModules, 0);
});

test('Phase 8 ResidentialStore dossier mode preserves circuit and supports exitDossierToEdit', () => {
  const st = new ResidentialStore(false);
  st.selectApartmentPreset('apt-subpanel');
  assert.equal(st.resMode, 'building');
  const countBefore = st.comps.length;

  st.setResMode('dossier');
  assert.equal(st.resMode, 'dossier');
  assert.equal(st.comps.length, countBefore);
  assert.equal(st.unifilar.rcdGroups.filter((g) => g.rcdId !== null).length, 2);

  st.exitDossierToEdit();
  assert.equal(st.resMode, 'building');
  assert.equal(st.buildingView, 'apartment');
  assert.equal(st.comps.length, countBefore);

  // Returning to free draft preserves free edits
  st.setResMode('free');
  const cid = st.addComp('oven', [500, 300]);
  st.setResMode('dossier');
  assert.equal(st.unifilar.unprotectedLoads.some((u) => u.compId === cid), true);
  st.exitDossierToEdit();
  assert.equal(st.resMode, 'free');
  assert.equal(st.comps.some((c) => c.id === cid), true);
});


