import type { CompType } from '../engine/types';
import { NAMES } from '../engine/types';
import { symbolKey, symbolUrl } from '../board/symbols';
const ORDER: (CompType | 'wire' | 'wire-l')[] = ['wire', 'wire-l', 'battery', 'lamp', 'switch', 'resistor', 'ammeter', 'voltmeter'];
export default function Palette({ onAdd }: { onAdd: (t: CompType | 'wire' | 'wire-l') => void }) {
  return (
    <aside id="pal">
      <h3>العناصر والأسلاك</h3>
      {ORDER.map((t) => (
        <div key={t} className="it" draggable onClick={() => onAdd(t)} onDragStart={(e) => e.dataTransfer.setData('text/plain', t)}>
          <img src={symbolUrl(symbolKey(t))} alt="" draggable={false} /><span>{NAMES[t]}</span>
        </div>
      ))}
      <p className="tip">اسحب العنصر إلى اللوحة أو انقر عليه لإضافته.</p>
    </aside>
  );
}
