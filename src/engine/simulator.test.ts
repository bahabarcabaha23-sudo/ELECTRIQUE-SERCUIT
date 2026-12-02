import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from './simulator';
import { mapOf, resolveWireSnap, termPos, wirePts } from './geometry';
import type { Comp, Wire } from './types';

test('straight wirePts produces direct 2-point segment and L-wire produces 3-point corner', () => {
  const comps: Comp[] = [
    { id: 'c1', t: 'battery', x: 200, y: 200, r: 0, V: 4.5 },
    { id: 'c2', t: 'lamp', x: 400, y: 350, r: 0, V: 6 },
  ];
  const m = mapOf(comps);
  const straight = wirePts(m, { a: 'c1.1', b: 'c2.0' });
  assert.equal(straight.length, 2);
  assert.deepEqual(straight, [[250, 200], [350, 350]]);

  const corner = wirePts(m, { a: 'c1.1', b: 'c2.0', corner: 'hv' });
  assert.equal(corner.length, 3);
  assert.deepEqual(corner, [[250, 200], [350, 200], [350, 350]]);
});

test('resolveWireSnap prioritizes terminal -> node -> wire body -> grid', () => {
  const comps: Comp[] = [{ id: 'c1', t: 'battery', x: 200, y: 200, r: 0, V: 4.5 }];
  const wires: Wire[] = [{ a: [300, 300], b: [500, 300] }];
  const m = mapOf(comps);

  const termHit = resolveWireSnap(comps, wires, m, [246, 203]);
  assert.equal(termHit.kind, 'term');
  assert.equal(termHit.end, 'c1.1');

  const nodeHit = resolveWireSnap(comps, wires, m, [305, 304]);
  assert.equal(nodeHit.kind, 'node');
  assert.deepEqual(nodeHit.pos, [300, 300]);

  const wireHit = resolveWireSnap(comps, wires, m, [402, 305]);
  assert.equal(wireHit.kind, 'wire');
  assert.deepEqual(wireHit.pos, [400, 300]);

  const gridHit = resolveWireSnap(comps, wires, m, [612, 438]);
  assert.equal(gridHit.kind, 'grid');
  assert.deepEqual(gridHit.pos, [600, 450]);
});

test('simulate closes circuit across straight wires and T-junctions', () => {
  const comps: Comp[] = [
    { id: 'B', t: 'battery', x: 300, y: 300, r: 0, V: 6 },
    { id: 'S', t: 'switch', x: 500, y: 300, r: 0, on: true },
    { id: 'L', t: 'lamp', x: 700, y: 300, r: 0, V: 6 },
  ];
  const wires: Wire[] = [
    { a: 'B.1', b: 'S.0' },
    { a: 'S.1', b: 'L.0' },
    { a: 'L.1', b: [750, 400] },
    { a: [750, 400], b: [250, 400] },
    { a: [400, 400], b: 'B.0' },
  ];
  const sim = simulate(comps, wires);
  assert.equal(sim.status, 'closed');
  assert.ok(sim.results.L.o > 0);
  assert.deepEqual(termPos(mapOf(comps), 'B.1'), [350, 300]);
});

import { wireFlows } from './flow';
import { isCircuitComplete, pickRange } from './status';
import { colorBands } from './colorCode';
import { AMMETER_RANGES, VOLTMETER_RANGES } from './options';

test('isCircuitComplete distinguishes complete, open-switch, loose, dangling, and short circuits', () => {
  const comps: Comp[] = [
    { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
    { id: 'S', t: 'switch', x: 400, y: 200, r: 0, on: false },
    { id: 'L', t: 'lamp', x: 600, y: 200, r: 0, V: 6 },
  ];
  const wires: Wire[] = [
    { a: 'B.1', b: 'S.0' },
    { a: 'S.1', b: 'L.0' },
    { a: 'L.1', b: 'B.0' },
  ];
  // Complete even with switch open
  assert.equal(isCircuitComplete(simulate(comps, wires), comps), true);

  // Incomplete when wire removed
  assert.equal(isCircuitComplete(simulate(comps, wires.slice(0, 2)), comps), false);

  // Incomplete when dangling wire added
  assert.equal(isCircuitComplete(simulate(comps, [...wires, { a: 'B.1', b: [300, 100] }]), comps), false);

  // Incomplete on short circuit (ammeter in parallel across battery)
  const shortComps: Comp[] = [
    { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
    { id: 'A', t: 'ammeter', x: 400, y: 200, r: 0 },
  ];
  const shortWires: Wire[] = [
    { a: 'B.1', b: 'A.0' },
    { a: 'A.1', b: 'B.0' },
  ];
  assert.equal(isCircuitComplete(simulate(shortComps, shortWires), shortComps), false);
});

test('colorBands and pickRange compute accurate resistor bands and meter auto-ranges', () => {
  const bands = (r: number) => colorBands(r).map((b) => b.nameAr);
  assert.deepEqual(bands(10), ['بني', 'أسود', 'أسود', 'ذهبي']);
  assert.deepEqual(bands(22), ['أحمر', 'أحمر', 'أسود', 'ذهبي']);
  assert.deepEqual(bands(100), ['بني', 'أسود', 'بني', 'ذهبي']);
  assert.deepEqual(bands(470), ['أصفر', 'بنفسجي', 'بني', 'ذهبي']);
  assert.deepEqual(bands(1000), ['بني', 'أسود', 'أحمر', 'ذهبي']);

  assert.equal(pickRange(0, AMMETER_RANGES), 0.01);
  assert.equal(pickRange(0.375, AMMETER_RANGES), 0.5);
  assert.equal(pickRange(2.5, AMMETER_RANGES), 3);
  assert.equal(pickRange(4.5, VOLTMETER_RANGES), 6);
  assert.equal(pickRange(14, VOLTMETER_RANGES), 15);
});

test('wireFlows computes exact KCL flow directions in series, parallel, and mixed circuits', () => {
  // Mixed circuit: B (6V) -> R1 (10Ω) -> node J -> parallel (R2=20Ω, R3=20Ω) -> node J2 -> B.0
  const comps: Comp[] = [
    { id: 'B', t: 'battery', x: 150, y: 300, r: 0, V: 6 },
    { id: 'R1', t: 'resistor', x: 350, y: 300, r: 0, R: 10 },
    { id: 'R2', t: 'resistor', x: 600, y: 200, r: 0, R: 20 },
    { id: 'R3', t: 'resistor', x: 600, y: 400, r: 0, R: 20 },
  ];
  // Total R = 10 + (20||20) = 20 Ω -> I_main ≈ 0.3 A, I_branch ≈ 0.15 A each
  const wires: Wire[] = [
    { a: 'B.1', b: 'R1.0' },       // +0.30 A (a->b)
    { a: 'R1.1', b: [450, 300] },  // +0.30 A (a->b)
    { a: [450, 300], b: 'R2.0' },  // +0.15 A (a->b)
    { a: 'R3.0', b: [450, 300] },  // -0.15 A (b->a, reversed wire orientation!)
    { a: 'R2.1', b: [750, 300] },  // +0.15 A (a->b)
    { a: 'R3.1', b: [750, 300] },  // +0.15 A (a->b)
    { a: [750, 300], b: [750, 500] }, // +0.30 A (a->b)
    { a: [750, 500], b: [100, 500] }, // +0.30 A (a->b)
    { a: [100, 500], b: 'B.0' },      // +0.30 A (a->b)
  ];
  const sim = simulate(comps, wires);
  const fl = wireFlows(comps, wires, sim);
  assert.ok(fl[0] > 0.28 && fl[0] < 0.32);
  assert.ok(fl[1] > 0.28 && fl[1] < 0.32);
  assert.ok(fl[2] > 0.14 && fl[2] < 0.16);
  assert.ok(fl[3] < -0.14 && fl[3] > -0.16);
  assert.ok(fl[4] > 0.14 && fl[4] < 0.16);
  assert.ok(fl[5] > 0.14 && fl[5] < 0.16);
  assert.ok(fl[6] > 0.28 && fl[6] < 0.32);
  assert.ok(fl[7] > 0.28 && fl[7] < 0.32);
  assert.ok(fl[8] > 0.28 && fl[8] < 0.32);
});

test('diode conducts forward with ~0.7V drop and blocks reverse bias', () => {
  const mk = (r: number): [Comp[], Wire[]] => [
    [
      { id: 'B', t: 'battery', x: 200, y: 200, r: 0, V: 6 },
      { id: 'D', t: 'diode', x: 400, y: 200, r, },
      { id: 'L', t: 'lamp', x: 600, y: 200, r: 0, V: 6 },
    ],
    [
      { a: 'B.1', b: 'D.0' },
      { a: 'D.1', b: 'L.0' },
      { a: 'L.1', b: 'B.0' },
    ],
  ];

  // Forward bias (r=0: B.1(+) -> D.0 anode -> D.1 cathode -> Lamp -> B.0)
  const [fComps, fWires] = mk(0);
  const fSim = simulate(fComps, fWires);
  assert.equal(fSim.status, 'closed');
  assert.equal(fSim.results.D.active, true);
  assert.ok(fSim.results.D.dv >= 0.69 && fSim.results.D.dv < 0.9);
  assert.ok(fSim.results.L.o > 0.5);

  // Reverse bias (wire B.1 to D.1 cathode and D.0 anode to Lamp)
  const rWires: Wire[] = [
    { a: 'B.1', b: 'D.1' },
    { a: 'D.0', b: 'L.0' },
    { a: 'L.1', b: 'B.0' },
  ];
  const rSim = simulate(fComps, rWires);
  assert.equal(rSim.status, 'open');
  assert.equal(rSim.results.D.active, false);
  assert.ok(rSim.results.D.dv < -5.5);
  assert.equal(rSim.results.L.o, 0);
});

test('motor, bell, buzzer, and inductor operate and report accurate readings', () => {
  const comps: Comp[] = [
    { id: 'B', t: 'battery', x: 150, y: 200, r: 0, V: 6 },
    { id: 'M', t: 'motor', x: 350, y: 200, r: 0, V: 6 },
    { id: 'BL', t: 'bell', x: 550, y: 200, r: 0, V: 6 },
    { id: 'BZ', t: 'buzzer', x: 750, y: 200, r: 0, V: 6 },
    { id: 'IN', t: 'inductor', x: 950, y: 200, r: 0, L: 47, R: 10 },
  ];
  // Parallel loads across 6V battery so each gets full 6V
  const wires: Wire[] = [
    { a: 'B.1', b: 'M.0' }, { a: 'M.1', b: 'B.0' },
    { a: 'B.1', b: 'BL.0' }, { a: 'BL.1', b: 'B.0' },
    { a: 'B.1', b: 'BZ.0' }, { a: 'BZ.1', b: 'B.0' },
    { a: 'B.1', b: 'IN.0' }, { a: 'IN.1', b: 'B.0' },
  ];
  const sim = simulate(comps, wires);
  assert.equal(sim.status, 'closed');
  assert.equal(sim.loose.length, 0);
  assert.equal(sim.results.M.active, true);
  assert.equal(sim.results.BL.active, true);
  assert.equal(sim.results.BZ.active, true);
  assert.equal(sim.results.IN.active, true);
  // I_inductor = 6V / 10Ω = 0.6A
  assert.ok(Math.abs(sim.results.IN.i - 0.6) < 0.05);
});

test('transistor (B=0, C=1, E=2) switches Collector-Emitter load when Base is forward-biased', () => {
  const comps: Comp[] = [
    { id: 'B', t: 'battery', x: 150, y: 300, r: 0, V: 6 },
    { id: 'S', t: 'switch', x: 300, y: 250, r: 0, on: false },
    { id: 'RB', t: 'resistor', x: 450, y: 250, r: 0, R: 470 },
    { id: 'Q', t: 'transistor', x: 650, y: 300, r: 0 },
    { id: 'L', t: 'lamp', x: 650, y: 150, r: 0, V: 6 },
  ];
  const m = mapOf(comps);
  assert.deepEqual(termPos(m, 'Q.0'), [600, 300]); // B
  assert.deepEqual(termPos(m, 'Q.1'), [675, 250]); // C
  assert.deepEqual(termPos(m, 'Q.2'), [675, 350]); // E

  const wires: Wire[] = [
    { a: 'B.1', b: 'S.0' },
    { a: 'S.1', b: 'RB.0' },
    { a: 'RB.1', b: 'Q.0' }, // Base
    { a: 'B.1', b: 'L.0' },
    { a: 'L.1', b: 'Q.1' }, // Collector
    { a: 'Q.2', b: 'B.0' }, // Emitter
  ];

  // Switch open -> Base off -> Lamp off
  const simOff = simulate(comps, wires);
  assert.equal(simOff.results.Q.active, false);
  assert.ok(simOff.results.L.o === 0);

  // Switch closed -> Base forward biased -> Lamp turns ON
  comps[1].on = true;
  const simOn = simulate(comps, wires);
  assert.equal(simOn.status, 'closed');
  assert.equal(simOn.results.Q.active, true);
  assert.ok(simOn.results.Q.i > 0.3);
  assert.ok(simOn.results.L.o > 0.5);

  const fl = wireFlows(comps, wires, simOn);
  assert.ok(fl[2] > 0.005); // Base current > 5 mA
  assert.ok(fl[4] > 0.3);   // Collector current
  assert.ok(fl[5] > fl[4]); // Emitter current = Ib + Ic
});

test('relay (0-1 coil, 2-3 contact) isolates control loop and closes secondary load loop when energized', () => {
  const comps: Comp[] = [
    { id: 'B1', t: 'battery', x: 150, y: 250, r: 0, V: 6 },
    { id: 'S1', t: 'switch', x: 300, y: 200, r: 0, on: false },
    { id: 'K', t: 'relay', x: 500, y: 250, r: 0, V: 6 },
    { id: 'B2', t: 'battery', x: 850, y: 250, r: 0, V: 6 },
    { id: 'L', t: 'lamp', x: 700, y: 150, r: 0, V: 6 },
  ];
  const m = mapOf(comps);
  assert.deepEqual(termPos(m, 'K.0'), [450, 225]);
  assert.deepEqual(termPos(m, 'K.1'), [450, 275]);
  assert.deepEqual(termPos(m, 'K.2'), [550, 225]);
  assert.deepEqual(termPos(m, 'K.3'), [550, 275]);

  const wires: Wire[] = [
    // Coil loop
    { a: 'B1.1', b: 'S1.0' },
    { a: 'S1.1', b: 'K.0' },
    { a: 'K.1', b: 'B1.0' },
    // Secondary load loop through relay contact 2-3
    { a: 'B2.1', b: 'L.0' },
    { a: 'L.1', b: 'K.2' },
    { a: 'K.3', b: 'B2.0' },
  ];

  // Switch open -> Relay off -> Lamp off
  const simOff = simulate(comps, wires);
  assert.equal(simOff.results.K.active, false);
  assert.equal(simOff.results.L.o, 0);

  // Switch closed -> Coil energized -> Relay contact closes -> Lamp ON
  comps[1].on = true;
  const simOn = simulate(comps, wires);
  assert.equal(simOn.status, 'closed');
  assert.equal(simOn.results.K.active, true);
  assert.ok(simOn.results.L.o > 0.7);
  assert.ok(Math.abs((simOn.results.K.i2 ?? 0) - 0.5) < 0.08);
});


