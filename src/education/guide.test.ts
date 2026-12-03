import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { NAMES, type CompType } from '../engine/types';
import { CONDUCTOR_META, RES_COMP_TYPES } from '../engine/residential/catalog';
import type { ConductorRole } from '../engine/residential/types';

// السماح لبيئة Node بتحميل استيرادات الصور (.png / .svg) التي يوفّرها Vite أثناء وقت التشغيل
const assetLoaderSource = `
export async function load(url, context, nextLoad) {
  if (/\\.(png|svg|jpe?g|webp)$/i.test(url)) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default ' + JSON.stringify(url) + ';',
    };
  }
  return nextLoad(url, context);
}
`;
register(`data:text/javascript;base64,${Buffer.from(assetLoaderSource).toString('base64')}`);

const ROLES: readonly ConductorRole[] = ['L', 'N', 'PE', 'SW'];

test('guideRegistry covers 100% of Residential and General Lab components and wires', async () => {
  const { getAllGuideEntries, getGuideCounts, getGuideEntry } = await import('./guideRegistry');

  const counts = getGuideCounts();
  assert.equal(counts.residential, 24);
  assert.equal(counts.lab, 14);
  assert.equal(counts.total, 38);
  assert.equal(getAllGuideEntries().length, 38);

  for (const resType of RES_COMP_TYPES) {
    const entry = getGuideEntry('residential', resType);
    assert.ok(entry, `Missing residential guide for ${resType}`);
    assert.equal(entry.domain, 'residential');
    assert.equal(entry.componentId, resType);
  }

  for (const role of ROLES) {
    const entry = getGuideEntry('residential', `wire:${role}`);
    assert.ok(entry, `Missing residential wire guide for ${role}`);
    assert.equal(entry.domain, 'residential');
    assert.equal(entry.componentId, `wire:${role}`);
    assert.ok(CONDUCTOR_META[role]);
  }

  for (const labType of Object.keys(NAMES) as Array<keyof typeof NAMES>) {
    const entry = getGuideEntry('lab', labType);
    assert.ok(entry, `Missing lab guide for ${labType}`);
    assert.equal(entry.domain, 'lab');
    assert.equal(entry.componentId, labType === 'wire-l' ? 'wire' : labType);
  }

  const labWire = getGuideEntry('lab', 'wire');
  assert.ok(labWire, 'Missing lab wire guide');
  assert.equal(labWire.componentId, 'wire');
  assert.equal(getGuideEntry('lab', 'wire-l')?.componentId, 'wire');
});

test('every guide entry has all 7 complete educational sections and a valid circuit example', async () => {
  const { getAllGuideEntries } = await import('./guideRegistry');
  const entries = getAllGuideEntries();

  for (const entry of entries) {
    assert.ok(entry.componentNameAr.trim().length > 0, `${entry.entryKey} missing Arabic name`);
    assert.ok(entry.componentNameEn.trim().length > 0, `${entry.entryKey} missing English name`);
    assert.ok(entry.image.trim().length > 0, `${entry.entryKey} missing image`);
    assert.ok(entry.electricalSymbol.trim().length > 0, `${entry.entryKey} missing electricalSymbol`);
    assert.ok(entry.description.trim().length > 20, `${entry.entryKey} description too short`);

    assert.ok(entry.purpose.mainRole.trim().length > 0, `${entry.entryKey} mainRole`);
    assert.ok(entry.purpose.whyNeeded.trim().length > 0, `${entry.entryKey} whyNeeded`);
    assert.ok(entry.purpose.problemSolved.trim().length > 0, `${entry.entryKey} problemSolved`);
    assert.ok(entry.purpose.residentialUse.trim().length > 0, `${entry.entryKey} residentialUse`);
    assert.ok(entry.purpose.differenceFromSimilar.trim().length > 0, `${entry.entryKey} diff`);

    assert.ok(entry.workingPrinciple.summary.trim().length > 0, `${entry.entryKey} working summary`);
    assert.ok(entry.workingPrinciple.steps.length >= 2, `${entry.entryKey} steps`);
    assert.ok(entry.workingPrinciple.states.length >= 1, `${entry.entryKey} states`);

    assert.ok(entry.terminals.length >= 1, `${entry.entryKey} terminals`);
    assert.ok(entry.connectionInstructions.summary.trim().length > 0, `${entry.entryKey} conn summary`);
    assert.ok(entry.connectionInstructions.wiringMistakes.length >= 1, `${entry.entryKey} wiringMistakes`);

    assert.ok(entry.specifications.length >= 2, `${entry.entryKey} specs`);
    assert.ok(entry.commonMistakes.length >= 1, `${entry.entryKey} commonMistakes`);
    assert.ok(entry.safetyWarnings.length >= 1, `${entry.entryKey} safetyWarnings`);

    const ex = entry.circuitExample;
    assert.ok(ex.title.trim().length > 0);
    assert.ok(ex.nodes.length >= 2, `${entry.entryKey} needs at least 2 nodes in example`);
    assert.ok(ex.wires.length >= 1, `${entry.entryKey} needs at least 1 wire in example`);
    assert.ok(ex.steps.length >= 1, `${entry.entryKey} ex.steps`);

    const nodeIds = new Set(ex.nodes.map((n) => n.id));
    for (const w of ex.wires) {
      assert.ok(nodeIds.has(w.from), `${entry.entryKey} wire references missing node ${w.from}`);
      assert.ok(nodeIds.has(w.to), `${entry.entryKey} wire references missing node ${w.to}`);
    }
    if (!entry.componentId.startsWith('wire')) {
      assert.ok(
        ex.nodes.some((n) => n.isTarget),
        `${entry.entryKey} example should highlight its target component`,
      );
    }
  }
});

test('lamp entries are cleanly disambiguated between lab (DC) and residential (230V AC)', async () => {
  const { getGuideEntry } = await import('./guideRegistry');
  const labLamp = getGuideEntry('lab', 'lamp');
  const resLamp = getGuideEntry('residential', 'lamp');
  assert.ok(labLamp && resLamp);
  assert.notEqual(labLamp.entryKey, resLamp.entryKey);
  assert.equal(labLamp.electricalSymbol, 'lab_lamp');
  assert.equal(resLamp.electricalSymbol, 'res_lamp');
});
