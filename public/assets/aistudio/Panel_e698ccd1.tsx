import { useStore } from '../useStore';
import { NAMES } from '../engine/types';
import type { CompType } from '../engine/types';
import { fI, fR, fV } from '../engine/format';
import { messages } from './messages';
const OPTS: Partial<Record<CompType, [string, number[], 'V' | 'R']>> = {
  battery: ['توتر المولد (V)', [1.5, 3, 4.5, 6, 9, 12], 'V'], lamp: ['التوتر الاسمي للمصباح (V)', [3, 4.5, 6, 12], 'V'],
  resistor: ['قيمة المقاومة (Ω)', [10, 22, 47, 100, 220, 470, 1000], 'R'],
};
export default function Panel({ onFit }: { onFit: () => void }) {
  const st = useStore(), { sel, comps, sim } = st, c = comps.find((c) => c.id === sel.comp), opt = c && OPTS[c.t], w = sel.wire !== null ? st.wires[sel.wire] : undefined;
  return (
    <aside id="pr">
      <h3>الخصائص والتحكم</h3>
      {sel.all ? (<>
        <b>الدارة كاملة</b><p className="tip">اسحب أي عنصر أو سلك لنقل الدارة كلها. استعمل عجلة الفأرة أو الأزرار للتكبير.</p>
        <div className="ac"><button onClick={onFit}>⤢ تكبير على الدارة</button><button onClick={() => st.removeSelected()}>حذف الكل</button></div>
      </>) : c ? (<>
        <b>{NAMES[c.t]}</b> <small className="mut">• {c.r}°</small>
        {opt && <label>{opt[0]}<select value={c[opt[2]]} onChange={(e) => st.setProp(c.id, opt[2], +e.target.value)}>{opt[1].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>}
        {c.t === 'switch' && <button onClick={() => st.toggleSwitch(c.id)}>{c.on ? 'فتح القاطعة' : 'إغلاق القاطعة'}</button>}
        <div className="ac"><button onClick={() => st.rotate()}>⟳ تدوير 90°</button><button onClick={() => st.removeSelected()}>حذف</button></div>
      </>) : sel.wire !== null ? (<>
        <b>سلك توصيل</b><p className="tip">اسحب السلك من وسطه لنقله، واسحب الدائرة البرتقالية لربطها بقطب أو بسلك آخر (تصبح خضراء).</p>
        <div className="ac"><button onClick={() => st.rotate()}>⟳ تدوير السلك</button><button onClick={() => st.removeSelected()}>حذف</button></div>
        <div className="ac"><button onClick={() => st.toggleCorner()}>{w?.corner ? '▭ سلك مستقيم' : '⌐ زاوية قائمة'}</button>{w?.corner && <button onClick={() => st.flipCorner()}>⇄ عكس الزاوية</button>}</div>
      </>) : (
        <p className="tip">• حدّد أي عنصر واضغط <b>R</b> أو ⟳ لتدويره.<br />• اسحب أي عنصر أو سلك لنقله.<br />• للتوصيل: اسحب من قطب إلى قطب، أو ألصق طرف سلك بسلك آخر.<br />• Ctrl + A لتحديد الدارة كاملة، وعجلة الفأرة للتكبير.</p>
      )}
      {comps.length > 0 && (<>
        <h3>جدول المقاييس (I / U / R)</h3>
        <table className="m-table"><thead><tr><th>العنصر</th><th>R</th><th>U</th><th>I</th></tr></thead><tbody>
          {comps.map((k) => { const r = sim.results[k.id]; return (
            <tr key={k.id}><td>{NAMES[k.t]}</td><td className="ltr">{fR(k)}</td><td className="ltr">{k.t === 'battery' ? `${k.V} V` : fV(r?.dv ?? 0)}</td><td className="ltr">{fI(r?.i ?? 0)}</td></tr>); })}
        </tbody></table>
      </>)}
      <h3>فحص الدارة</h3>
      {messages(sim, comps).map(([l, t], i) => <div key={i} className={`st m${l}`}>{t}</div>)}
    </aside>
  );
}
