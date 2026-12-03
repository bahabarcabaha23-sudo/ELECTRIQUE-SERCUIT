import { useStore } from '../useStore';
import { NAMES } from '../engine/types';
import { fI, fR, fV, fVs } from '../engine/format';
import { COMP_EXTRA_OPTIONS, COMP_PROP_OPTIONS } from '../engine/options';
import { messages } from './messages';
import { useSmartPanel } from './useSmartPanel';
import type { GuideOpenRequest } from '../education/types';

export default function Panel({
  onFit,
  onOpenGuide,
}: {
  onFit: () => void;
  onOpenGuide?: (req: GuideOpenRequest) => void;
}) {
  const smart = useSmartPanel();
  const st = useStore();
  const { sel, comps, sim, tool } = st;
  const c = comps.find((k) => k.id === sel.comp);
  const opt = c && COMP_PROP_OPTIONS[c.t];
  const extraOpt = c && COMP_EXTRA_OPTIONS[c.t];
  const cRes = c ? sim.results[c.id] : undefined;
  const w = sel.wire !== null ? st.wires[sel.wire] : undefined;

  const toggleLabel = smart.manualOpen
    ? 'تصغير نافذة الخصائص والتحكم والعودة للوضع التلقائي'
    : 'تكبير وتثبيت نافذة الخصائص والتحكم';

  return (
    <aside
      id="pr"
      className={`panel smart-panel smart-end${smart.expanded ? ' expanded' : ''}${smart.manualOpen ? ' manual' : ''}`}
      aria-label="الخصائص والتحكم"
      {...smart.panelProps}
    >
      <button
        type="button"
        className={`smart-toggle-btn${smart.manualOpen ? ' on' : ''}`}
        aria-controls="pr-body"
        aria-label={toggleLabel}
        title={smart.manualOpen ? 'تصغير (وضع تلقائي)' : smart.expanded ? 'تكبير وتثبيت' : 'فتح وتكبير'}
        {...smart.toggleButtonProps}
      >
        {smart.manualOpen ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
            <path d="M5 5v14" />
          </svg>
        ) : smart.expanded ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 3 21 3 21 9" />
            <polyline points="9 21 3 21 3 15" />
            <line x1="21" y1="3" x2="14" y2="10" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
            <path d="M19 5v14" />
          </svg>
        )}
      </button>

      <button
        type="button"
        className="smart-rail"
        tabIndex={-1}
        aria-hidden={smart.expanded}
        aria-label="فتح الخصائص والتحكم"
        {...smart.railButtonProps}
      >
        <span className="smart-ico" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
            <circle cx="9" cy="6" r="2" fill="currentColor" />
            <circle cx="15" cy="12" r="2" fill="currentColor" />
            <circle cx="10" cy="18" r="2" fill="currentColor" />
          </svg>
        </span>
        <span className="smart-rail-title">الخصائص والتحكم</span>
      </button>

      <div className="smart-drawer">
        <div className="aside-head smart-head">
          <div className="smart-head-main">
            <span className="smart-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
                <circle cx="9" cy="6" r="2" fill="currentColor" />
                <circle cx="15" cy="12" r="2" fill="currentColor" />
                <circle cx="10" cy="18" r="2" fill="currentColor" />
              </svg>
            </span>
            <span className="smart-title">الخصائص والتحكم</span>
          </div>
        </div>

        <div id="pr-body" className="smart-body" aria-hidden={!smart.expanded}>
          <div className="panel-sec">
            {tool === 'wire' && (
              <div className="st mi">
                وضع السلك المستقيم مفعّل: انقر على نقطة البداية ثم النهاية. للإلغاء اضغط <b>Esc</b> أو نقر يمين.
              </div>
            )}
            {sel.all ? (
              <>
                <div className="prop-title">
                  <b>الدارة كاملة</b>
                  <span className="mut">{comps.length} عنصر · {st.wires.length} سلك</span>
                </div>
                <p className="tip">اسحب أي عنصر أو سلك لنقل الدارة كلها، أو استخدم أزرار التدوير والحذف.</p>
                <div className="ac">
                  <button type="button" onClick={() => st.rotate()}>⟳ تدوير 90°</button>
                  <button type="button" onClick={onFit}>⤢ تكبير على الدارة</button>
                  <button type="button" className="danger" onClick={() => st.removeSelected()}>حذف الكل</button>
                </div>
              </>
            ) : c ? (
              <>
                <div className="prop-title">
                  <b>{NAMES[c.t]}</b>
                  <span className="mut tnum">• {c.r}°</span>
                </div>
                {opt && (
                  <label className="fld">
                    <span>{opt[0]}</span>
                    <select value={c[opt[2]]} onChange={(e) => st.setProp(c.id, opt[2], +e.target.value)}>
                      {opt[1].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {extraOpt && (
                  <label className="fld">
                    <span>{extraOpt[0]}</span>
                    <select value={c[extraOpt[2]]} onChange={(e) => st.setProp(c.id, extraOpt[2], +e.target.value)}>
                      {extraOpt[1].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {c.t === 'diode' && (
                  <p className="tip">
                    • المصعد (+) ← المهبط (الخط البرتقالي).
                    <br />• الحالة: <b>{cRes?.active ? 'موصل أمامياً ✓' : (cRes?.dv ?? 0) < -0.1 ? 'مانع عكسياً ✕' : 'غير منحاز'}</b>
                  </p>
                )}
                {c.t === 'transistor' && (
                  <p className="tip">
                    • الأقطاب: <b>B</b> القاعدة · <b>C</b> المجمع · <b>E</b> الباعث (NPN).
                    <br />• الحالة: <b>{cRes?.active ? 'موصل (ON) ✓' : 'مغلق (OFF)'}</b> · <span className="ltr tnum">Ib={fI(cRes?.i2 ?? 0)}</span>
                  </p>
                )}
                {c.t === 'relay' && (
                  <p className="tip">
                    • اليسار: ملف التحكم · اليمين: تماس التبديل.
                    <br />• الحالة: <b>{cRes?.active ? 'مفعّل (التماس مغلق) ✓' : 'غير مفعّل (مفتوح)'}</b>
                    <br />• تيار الحمل: <span className="ltr tnum">{fI(cRes?.i2 ?? 0)}</span>
                  </p>
                )}
                {(c.t === 'motor' || c.t === 'bell' || c.t === 'buzzer') && (
                  <p className="tip">
                    • الحالة: <b>{cRes?.active ? (c.t === 'motor' ? 'يدور ✓' : c.t === 'bell' ? 'يرن ✓' : 'صوت نشط ✓') : 'متوقف'}</b>
                  </p>
                )}
                {c.t === 'switch' && (
                  <button type="button" className="full-btn" onClick={() => st.toggleSwitch(c.id)}>
                    {c.on ? 'فتح القاطعة' : 'إغلاق القاطعة'}
                  </button>
                )}
                <div className="ac">
                  <button type="button" onClick={() => st.rotate()}>⟳ تدوير 90°</button>
                  <button type="button" className="danger" onClick={() => st.removeSelected()}>حذف</button>
                </div>
                {onOpenGuide && (
                  <button
                    type="button"
                    className="full-btn"
                    onClick={() =>
                      onOpenGuide({
                        domain: 'lab',
                        componentId: c.t,
                        originCompId: c.id,
                        originWireIndex: null,
                      })
                    }
                  >
                    📘 شرح العنصر
                  </button>
                )}
              </>
            ) : sel.wire !== null ? (
              <>
                <div className="prop-title">
                  <b>سلك توصيل</b>
                  <span className="mut">{w?.corner ? 'زاوية قائمة' : 'مستقيم'}</span>
                </div>
                <p className="tip">اسحب السلك لنقله، أو اسحب العقدة البرتقالية لربطها بقطب أو بسلك آخر.</p>
                <div className="ac">
                  <button type="button" onClick={() => st.rotate()}>⟳ تدوير</button>
                  <button type="button" className="danger" onClick={() => st.removeSelected()}>حذف</button>
                </div>
                <div className="ac">
                  <button type="button" onClick={() => st.toggleCorner()}>{w?.corner ? '▭ سلك مستقيم' : '⌐ زاوية قائمة'}</button>
                  {w?.corner && <button type="button" onClick={() => st.flipCorner()}>⇄ عكس الزاوية</button>}
                </div>
                {onOpenGuide && (
                  <button
                    type="button"
                    className="full-btn"
                    onClick={() =>
                      onOpenGuide({
                        domain: 'lab',
                        componentId: 'wire',
                        originCompId: null,
                        originWireIndex: sel.wire,
                      })
                    }
                  >
                    📘 شرح العنصر
                  </button>
                )}
              </>
            ) : (
              <p className="tip">
                • حدّد عنصراً واضغط <b>R</b> لتدويره.
                <br />• اسحب العناصر أو الأسلاك بحرية مع التثبيت على الشبكة.
                <br />• للتوصيل: فعّل «سلك توصيل» أو اسحب من قطب إلى قطب.
                <br />• <b>Ctrl+A</b> لتحديد الكل · <b>Ctrl+Z</b> للتراجع.
              </p>
            )}
          </div>

          {comps.length > 0 && (
            <div className="panel-sec">
              <div className="sub-head">جدول المقاييس (I / U / R)</div>
              <table className="m-table">
                <thead>
                  <tr>
                    <th>العنصر</th>
                    <th>R</th>
                    <th>U</th>
                    <th>I</th>
                  </tr>
                </thead>
                <tbody>
                  {comps.map((k) => {
                    const r = sim.results[k.id];
                    return (
                      <tr key={k.id}>
                        <td>{NAMES[k.t]}</td>
                        <td className="ltr tnum">{fR(k)}</td>
                        <td className="ltr tnum">
                          {k.t === 'battery' ? `${k.V} V` : k.t === 'voltmeter' ? fVs(r?.dv ?? 0) : fV(r?.dv ?? 0)}
                        </td>
                        <td className="ltr tnum">{fI(r?.i ?? 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="panel-sec">
            <div className="sub-head">فحص الدارة</div>
            {messages(sim, comps).map(([l, t], i) => (
              <div key={i} className={`st m${l}`}>
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
