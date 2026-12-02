import type { ViewControls, ZoomState } from '../board/viewMath';

interface Props {
  paneId: 'schem' | 'real' | 'res';
  controls: ViewControls | null;
  zoom: ZoomState;
  maximized: boolean;
  onFit: () => void;
  onToggleMax: () => void;
}

/** شريط التكبير والاحتواء وتكبير النافذة العائم فوق زاوية كل لوحة */
export default function PaneControls({
  paneId,
  controls,
  zoom,
  maximized,
  onFit,
  onToggleMax,
}: Props) {
  const ariaLabel =
    paneId === 'schem'
      ? 'أدوات عرض المخطط الكهربائي'
      : paneId === 'real'
        ? 'أدوات عرض الدارة الحقيقية'
        : 'أدوات عرض التركيبات السكنية';
  return (
    <div
      className="pane-ctrls"
      role="toolbar"
      aria-label={ariaLabel}
      data-testid={`pane-ctrls-${paneId}`}
    >
      <div className="pane-ctrls-pill">
        <button
          type="button"
          className="ctrl-ico"
          disabled={!zoom.canIn}
          onClick={() => controls?.zoomCenter(1.25)}
          aria-label="تكبير"
          title="تكبير (+)"
          data-testid={`zoom-in-${paneId}`}
        >
          ＋
        </button>
        <button
          type="button"
          className="ctrl-ico"
          disabled={!zoom.canOut}
          onClick={() => controls?.zoomCenter(0.8)}
          aria-label="تصغير"
          title="تصغير (-)"
          data-testid={`zoom-out-${paneId}`}
        >
          －
        </button>
        <button
          type="button"
          className="ctrl-pct tnum"
          onClick={() => controls?.resetView()}
          aria-label="إعادة التكبير إلى 100%"
          title="إعادة العرض الكامل (100%)"
          data-testid={`zoom-pct-${paneId}`}
        >
          {zoom.pct}%
        </button>
        <button
          type="button"
          className="ctrl-fit"
          onClick={onFit}
          aria-label="تكبير على الدارة"
          title="تكبير على الدارة (0)"
          data-testid={`zoom-fit-${paneId}`}
        >
          ⤢ تكبير على الدارة
        </button>
        <button
          type="button"
          className={`ctrl-max${maximized ? ' on' : ''}`}
          aria-pressed={maximized}
          aria-label={maximized ? 'استعادة الحجم الطبيعي' : 'تكبير النافذة'}
          title={maximized ? 'استعادة الحجم الطبيعي (Esc)' : 'تكبير النافذة'}
          onClick={onToggleMax}
          data-testid={`pane-max-${paneId}`}
        >
          {maximized ? '✕' : '⛶'}
        </button>
      </div>
    </div>
  );
}
