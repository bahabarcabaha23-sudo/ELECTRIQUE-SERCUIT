import { useEffect, useRef, useState } from 'react';
import type { CompType, ToolMode } from '../engine/types';
import { PALETTE_GROUPS } from '../board/registry';
import { useSmartPanel } from './useSmartPanel';

export default function Palette({
  tool,
  onAdd,
  allowedTypes,
  maxCounts,
  counts,
}: {
  tool: ToolMode;
  onAdd: (t: CompType | 'wire' | 'wire-l') => void;
  allowedTypes?: readonly CompType[];
  maxCounts?: Partial<Record<CompType, number>>;
  counts?: Partial<Record<CompType, number>>;
}) {
  const smart = useSmartPanel();
  const [open, setOpen] = useState<Record<string, boolean>>({
    wires: true,
    sources: true,
    loads: true,
    control: true,
    meters: true,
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

  const toggleLabel = smart.manualOpen
    ? 'تصغير نافذة العناصر والأسلاك والعودة للوضع التلقائي'
    : 'تكبير وتثبيت نافذة العناصر والأسلاك';

  return (
    <aside
      id="pal"
      className={`pal smart-panel smart-start${smart.expanded ? ' expanded' : ''}${smart.manualOpen ? ' manual' : ''}`}
      aria-label="العناصر والأسلاك"
      {...smart.panelProps}
    >
      <button
        type="button"
        className={`smart-toggle-btn${smart.manualOpen ? ' on' : ''}`}
        aria-controls="pal-body"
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
        aria-label="فتح العناصر والأسلاك"
        {...smart.railButtonProps}
      >
        <span className="smart-ico" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <path d="M14 17.5h7M17.5 14v7" />
          </svg>
        </span>
        <span className="smart-rail-title">العناصر والأسلاك</span>
      </button>

      <div className="smart-drawer">
        <div className="aside-head smart-head">
          <div className="smart-head-main">
            <span className="smart-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <path d="M14 17.5h7M17.5 14v7" />
              </svg>
            </span>
            <span className="smart-title">العناصر والأسلاك</span>
          </div>
        </div>

        <div id="pal-body" className="smart-body" aria-hidden={!smart.expanded}>
          <div className="acc-list">
            {PALETTE_GROUPS.map((g) => {
              const visibleItems = g.items.filter((item) => {
                if (item.id === 'wire' || item.id === 'wire-l') return true;
                if (!allowedTypes) return true;
                return allowedTypes.includes(item.id);
              });
              if (visibleItems.length === 0) return null;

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
                      {visibleItems.map((item) => {
                        const active = item.id === 'wire' && tool === 'wire';
                        const touchOn = touchTip === item.id;
                        const max = item.id !== 'wire' && item.id !== 'wire-l' ? maxCounts?.[item.id] : undefined;
                        const used = item.id !== 'wire' && item.id !== 'wire-l' ? (counts?.[item.id] ?? 0) : 0;
                        const atLimit = max !== undefined && used >= max;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`it${active ? ' on' : ''}${touchOn ? ' touch-on' : ''}${atLimit ? ' at-limit' : ''}`}
                            aria-label={item.label}
                            aria-pressed={item.id === 'wire' ? active : undefined}
                            draggable={!atLimit}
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
                            onClick={() => onAdd(item.id)}
                            onDragStart={(e) => e.dataTransfer?.setData('text/plain', item.id)}
                          >
                            <img src={item.iconUrl} alt="" draggable={false} />
                            {max !== undefined && (
                              <span className="it-cap tnum" aria-hidden="true">{used}/{max}</span>
                            )}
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
          <p className="tip pal-tip">مرّر المؤشر فوق أي أيقونة لعرض اسمها، أو اسحبها إلى اللوحة.</p>
        </div>
      </div>
    </aside>
  );
}
