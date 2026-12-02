import { simulate } from './simulator';
import type { Comp, Wire } from './types';
const base: Comp[] = [{ id: 'B', t: 'battery', x: 300, y: 300, r: 0, V: 4.5 }, { id: 'S', t: 'switch', x: 500, y: 300, r: 0, on: true }, { id: 'L', t: 'lamp', x: 700, y: 300, r: 0, V: 6 }];
const lit = (w: Wire[]) => simulate(base, w).results.L.o > 0;
const chain: Wire[] = [{ a: 'B.1', b: [400, 300] }, { a: [400, 300], b: 'S.0' }, { a: 'S.1', b: [600, 300] }, { a: [600, 300], b: 'L.0' }, { a: 'L.1', b: [750, 400] }, { a: [750, 400], b: [250, 400] }, { a: [250, 400], b: 'B.0' }];
const tj: Wire[] = [{ a: 'B.1', b: 'S.0' }, { a: 'S.1', b: 'L.0' }, { a: 'L.1', b: [750, 400] }, { a: [750, 400], b: [500, 400] }, { a: [500, 400], b: [250, 400] }, { a: [300, 400], b: 'B.0' }];
const checks: [string, boolean][] = [['سلك مع سلك', lit(chain)], ['تفرّع على جسم سلك', lit(tj)], ['دارة مفتوحة', !lit(chain.slice(0, 3))],
  ['حالة مغلقة', simulate(base, chain).status === 'closed']];
checks.forEach(([n, ok]) => console.log(ok ? '✓' : '✗', n));
if (checks.some(([, ok]) => !ok)) throw new Error('selftest failed');
