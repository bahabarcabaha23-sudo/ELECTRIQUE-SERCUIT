import { useEffect, useRef, useState } from 'react';
import { RES_PALETTE_GROUPS } from '../../board/residential/residentialRegistry';
import type { ResRegistryItem } from '../../board/residential/residentialRegistry';
import { CONDUCTOR_META, WIRE_GAUGES } from '../../engine/residential/catalog';
import type { ConductorRole, ResCompType, WireGauge } from '../../engine/residential/types';
import { useSmartPanel } from '../useSmartPanel';

export default function ResidentialPalette({
  tool,
  activeRole,
  activeGauge,
  onSelectWireRole,
  onSelectGauge,
  onAddComp,
}: {
  tool: 'select' | 'wire';
  activeRole: ConductorRole;
  activeGauge: WireGauge;
  onSelectWireRole: (role: ConductorRole) => void;
  onSelectGauge: (gauge: WireGauge) => void;
  onAddComp: (t: ResCompType) => void;
}) {
  const smart = useSmartPanel();
  const [open, setOpen] = useState<Record<string, boolean>>({
    conductors: true,
    protection: true,
    control: true,
    loads: true,
  });
  const [touchTip, setTouchTip] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!smart.expanded) setTouchTip(null);
  }, [smart.expanded]);

  const showTouchTip = (id: string) => {
    setTouchTip(id);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setTouchTip(null), 1800);
  };

  const toggle = (id: string) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleItemClick = (item: ResRegistryItem) => {
    if (item.wireRole) {
      onSelectWireRole(item.wireRole);
    } else if (item.compType) {
      onAddComp(item.compType);
    }
  };

  const toggleLabel = smart.manualOpen
    ? 'تصغير نافذة عناصر التركيب والعودة للوضع التلقائي'
    : 'تكبير وتثبيت نافذة عناصر التركيب';

  return (
    <aside
      id="pal"
      className={`pal res-pal smart-panel smart-start${smart.expanded ? ' expanded' : ''}${smart.manualOpen ? ' manual' : ''}`}
      aria-label="عناصر التركيب السكني"
      data-testid="residential-palette"
      {...smart.panelProps}
    >
      <button
        type="button"
        className={`smart-toggle-btn${smart.manualOpen ? ' on' : ''}`}
        aria-controls="res-pal-body"
        aria-label={toggleLabel}
        title={smart.manualOpen ? 'تصغير (وضع تلقائي)' : smart.expanded ? 'تكبير وتثبيت' : 'فتح وتكبير'}
        {...smart.toggleButtonProps}
      >
        {smart.manualOpen ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
            <path d="M19 5v14" />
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
            <path d="M15 18l-6-6 6-6" />
            <path d="M5 5v14" />
          </svg>
        )}
      </button>

      <button
        type="button"
        className="smart-rail"
        tabIndex={-1}
        aria-hidden={smart.expanded}
        aria-label="فتح عناصر التركيب السكني"
        {...smart.railButtonProps}
      >
        <span className="smart-ico" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
        </span>
        <span className="smart-rail-title">عناصر التركيب</span>
      </button>

      <div className="smart-drawer">
        <div className="aside-head smart-head">
          <div className="smart-head-main">
            <span className="smart-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
              </svg>
            </span>
            <span className="smart-title">عناصر التركيب</span>
          </div>
        </div>

        <div id="res-pal-body" className="smart-body" aria-hidden={!smart.expanded}>
          <div className="res-gauge-bar">
            <span className="sub-head">مقطع السلك (mm²)</span>
            <div className="res-gauge-chips" role="group" aria-label="اختيار مقطع الموصل">
              {WIRE_GAUGES.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={activeGauge === g ? 'on' : ''}
                  aria-pressed={activeGauge === g}
                  onClick={() => onSelectGauge(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="acc-list">
            {RES_PALETTE_GROUPS.map((g) => {
              const isOpen = open[g.id];
              return (
                <section key={g.id} className="acc">
                  <button
                    type="button"
                    className="acc-btn"
                    aria-expanded={isOpen}
                    onClick={() => toggle(g.id)}
                  >
                    <span>{g.label}</span>
                    <span className="chev" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                  </button>
                  {isOpen && (
                    <div className="acc-body">
                      {g.items.map((item) => {
                        const isActiveWire = !!item.wireRole && tool === 'wire' && activeRole === item.wireRole;
                        const isSelectedRole = !!item.wireRole && activeRole === item.wireRole;
                        const touchOn = touchTip === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`it res-it${isActiveWire || isSelectedRole ? ' on' : ''}${touchOn ? ' touch-on' : ''}`}
                            aria-label={item.label}
                            aria-pressed={item.wireRole ? isActiveWire : undefined}
                            draggable
                            onPointerEnter={() => {
                              if (touchTip && touchTip !== item.id) setTouchTip(null);
                            }}
                            onPointerDown={(e) => {
                              if (e.pointerType === 'touch') showTouchTip(item.id);
                              else setTouchTip(null);
                            }}
                            onBlur={() => {
                              if (touchOn) setTouchTip(null);
                            }}
                            onClick={() => handleItemClick(item)}
                            onDragStart={(e) => e.dataTransfer?.setData('text/plain', item.id)}
                          >
                            <div className="res-it-thumb">
                              <img src={item.iconUrl} alt={item.label} draggable={false} loading="lazy" />
                              {item.wireRole && (
                                <span
                                  className="res-it-wire-badge ltr"
                                  style={{
                                    backgroundColor: CONDUCTOR_META[item.wireRole].colorHex,
                                  }}
                                  aria-hidden="true"
                                >
                                  {item.wireRole}
                                </span>
                              )}
                            </div>
                            <span className="res-it-ar">{item.label}</span>
                            <span className="res-it-en ltr" aria-hidden="true">{item.nameEn}</span>
                            <span className="it-tip" aria-hidden="true">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          <p className="tip pal-tip">اختر نوع الموصل (L/N/PE/SW) والمقطع، أو اسحب التجهيزات إلى اللوحة.</p>
        </div>
      </div>
    </aside>
  );
}
