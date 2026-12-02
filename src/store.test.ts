import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitStore } from './store';
import { mapOf, termPos } from './engine/geometry';

test('CircuitStore addComp snaps to 25px grid and undo reverts', () => {
  const s = new CircuitStore();
  assert.equal(s.canUndo(), false);

  s.addComp('battery', [213, 314]);
  assert.equal(s.comps.length, 1);
  assert.deepEqual([s.comps[0].x, s.comps[0].y], [225, 325]);
  assert.equal(s.canUndo(), true);

  s.undo();
  assert.equal(s.comps.length, 0);
  assert.equal(s.canUndo(), false);
});

test('CircuitStore rotate updates component angle and terminal coordinates', () => {
  const s = new CircuitStore();
  s.addComp('battery', [300, 300]);
  const id = s.comps[0].id;
  assert.deepEqual(termPos(mapOf(s.comps), `${id}.1`), [350, 300]);

  s.rotate(90);
  assert.equal(s.comps[0].r, 90);
  assert.deepEqual(termPos(mapOf(s.comps), `${id}.1`), [300, 350]);

  s.undo();
  assert.equal(s.comps[0].r, 0);
  assert.deepEqual(termPos(mapOf(s.comps), `${id}.1`), [350, 300]);
});

test('CircuitStore connectWire splits existing wire into junction node and undo reverts atomically', () => {
  const s = new CircuitStore();
  s.addComp('battery', [200, 200]);
  s.addComp('lamp', [600, 200]);
  s.addComp('resistor', [400, 350]);

  assert.equal(s.connectWire('c1.1', 'c2.0'), true);
  assert.equal(s.wires.length, 1);

  // Connecting to midpoint [400, 200] splits wire 0 into two segments + adds branch wire = 3 wires
  assert.equal(s.connectWire('c3.0', [400, 200]), true);
  assert.equal(s.wires.length, 3);
  assert.deepEqual(s.wires[0].b, [400, 200]);
  assert.deepEqual(s.wires[1].a, [400, 200]);

  s.undo();
  assert.equal(s.wires.length, 1);
});

test('CircuitStore removeSelected deletes component and its attached wires, selectAll + rotate + delete', () => {
  const s = new CircuitStore();
  s.addComp('battery', [200, 200]);
  s.addComp('lamp', [400, 200]);
  s.connectWire('c1.1', 'c2.0');
  s.connectWire('c2.1', 'c1.0');
  assert.equal(s.wires.length, 2);

  s.select('c1', null);
  s.removeSelected();
  assert.equal(s.comps.length, 1);
  assert.equal(s.wires.length, 0);

  s.undo();
  assert.equal(s.comps.length, 2);
  assert.equal(s.wires.length, 2);

  assert.equal(s.selectAll(), true);
  assert.equal(s.sel.all, true);

  s.rotate(90);
  assert.equal(s.comps[0].r, 90);
  assert.equal(s.comps[1].r, 90);

  s.removeSelected();
  assert.equal(s.comps.length, 0);
  assert.equal(s.wires.length, 0);
});
