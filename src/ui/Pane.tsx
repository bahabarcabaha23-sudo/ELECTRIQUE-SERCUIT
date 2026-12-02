import type { ReactNode } from 'react';
import type { ViewControls, ZoomState } from '../board/viewMath';
import PaneControls from './PaneControls';

interface Props<T extends 'schem' | 'real' | 'res'> {
  id: T;
  title: string;
  showHeader: boolean;
  maximized: boolean;
  hidden: boolean;
  controls: ViewControls | null;
  zoom: ZoomState;
  onFit: () => void;
  onToggleMax: () => void;
  onHoverChange: (id: T | null) => void;
  headerExtra?: ReactNode;
  overlay?: ReactNode;
  dataTestId?: string;
  children: ReactNode;
}

/** غلاف موحد لكل لوحة (المخطط أو العرض الواقعي) مع الحفاظ على ثبات شجرة الـ canvas عند التكبير */
export default function Pane<T extends 'schem' | 'real' | 'res'>({
  id,
  title,
  showHeader,
  maximized,
  hidden,
  controls,
  zoom,
  onFit,
  onToggleMax,
  onHoverChange,
  headerExtra,
  overlay,
  dataTestId,
  children,
}: Props<T>) {
  return (
    <div
      className={`pane pane-${id}${maximized ? ' maximized' : ''}${hidden ? ' pane-hidden' : ''}`}
      data-testid={dataTestId}
      data-maximized={maximized ? '1' : '0'}
      onPointerEnter={() => onHoverChange(id)}
      onPointerLeave={() => onHoverChange(null)}
      onPointerDown={() => onHoverChange(id)}
    >
      {showHeader || maximized ? (
        <div className="pane-head">
          <div className="pane-title-group">
            <span className="pane-title">{title}</span>
            {headerExtra}
          </div>
          {maximized && (
            <button
              type="button"
              className="restore-btn"
              onClick={onToggleMax}
              aria-label="استعادة الحجم الطبيعي"
              title="استعادة الحجم الطبيعي (Esc)"
              data-testid={`pane-restore-${id}`}
            >
              ✕ استعادة
            </button>
          )}
        </div>
      ) : null}

      <div className="pane-stage" key="stage">
        {children}
        <PaneControls
          paneId={id}
          controls={controls}
          zoom={zoom}
          maximized={maximized}
          onFit={onFit}
          onToggleMax={onToggleMax}
        />
        {overlay}
      </div>
    </div>
  );
}
