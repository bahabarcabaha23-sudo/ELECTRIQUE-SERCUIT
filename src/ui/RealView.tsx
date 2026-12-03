import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { RealBoard } from '../board/RealBoard';
import type { ViewControls, ZoomState } from '../board/viewMath';
import { fI } from '../engine/format';
import { store } from '../store';
import { useStore } from '../useStore';
import type { ContextMenuRequest } from '../education/types';
import Pane from './Pane';

interface Props {
  controlsRef: RefObject<ViewControls | null>;
  maximized: boolean;
  hidden: boolean;
  onToggleMax: () => void;
  onEmptyFit: () => void;
  onHoverChange: (id: 'schem' | 'real' | null) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
}

/** العرض الواقعي الجانبي: أجهزة حقيقية وأسلاك ملونة وتوهج وإبر قياس وأسهم تيار */
export default function RealView({
  controlsRef,
  maximized,
  hidden,
  onToggleMax,
  onEmptyFit,
  onHoverChange,
  onContextMenuReq,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const boardRef = useRef<RealBoard | null>(null);
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const ctxReqRef = useRef(onContextMenuReq);
  ctxReqRef.current = onContextMenuReq;
  const st = useStore();
  const [electronMode, setElectronMode] = useState(false);
  const [controls, setControls] = useState<ViewControls | null>(null);
  const [zoom, setZoom] = useState<ZoomState>({ pct: 100, canIn: true, canOut: false });

  useEffect(() => {
    const rb = new RealBoard(store);
    let dead = false;
    let ready = false;

    rb.onZoom = (pct, canIn, canOut) => {
      if (!dead) setZoom({ pct, canIn, canOut });
    };
    rb.onContextMenuReq = (req) => ctxReqRef.current?.(req);

    rb.init(host.current!).then(() => {
      ready = true;
      if (dead) {
        rb.destroy();
        return;
      }
      boardRef.current = rb;
      controlsRef.current = rb;
      setControls(rb);
      rb.setPaused(hiddenRef.current);
    });

    return () => {
      dead = true;
      boardRef.current = null;
      controlsRef.current = null;
      setControls(null);
      if (ready) rb.destroy();
    };
  }, [controlsRef]);

  useEffect(() => {
    boardRef.current?.setPaused(hidden);
  }, [hidden]);

  useEffect(() => {
    boardRef.current?.setElectronMode(electronMode);
  }, [electronMode]);

  const handleFit = () => {
    if (!boardRef.current?.fit()) onEmptyFit();
  };

  const isClosed = st.sim.status === 'closed';

  const headerExtra = (
    <>
      <span className={`real-status ${isClosed ? 'ok' : 'idle'}`} data-testid="real-status">
        {isClosed ? `✓ الدارة تعمل — I = ${fI(st.sim.mainI)}` : 'انقر على القاطعة لتشغيل الدارة'}
      </span>
      <div className="pane-actions">
        <button
          type="button"
          className={electronMode ? 'on' : ''}
          aria-pressed={electronMode}
          onClick={() => setElectronMode((v) => !v)}
          title="تبديل اتجاه الأسهم بين التيار الاصطلاحي وحركة الإلكترونات"
        >
          ⚛ حركة الإلكترونات
        </button>
      </div>
    </>
  );

  const legendOverlay = (
    <div className="real-legend" role="note" aria-label="وسيلة إيضاح اتجاه التيار">
      <span className={`legend-dot ${electronMode ? 'elec' : 'conv'}`} aria-hidden="true" />
      <span className="legend-text">
        {electronMode
          ? 'حركة الإلكترونات: من القطب السالب (−) للمولد عبر الدارة إلى القطب الموجب (+)'
          : 'اتجاه التيار الاصطلاحي: من القطب الموجب (+) للمولد عبر الدارة إلى القطب السالب (−)'}
      </span>
    </div>
  );

  return (
    <Pane
      id="real"
      title="العرض الواقعي"
      showHeader={true}
      maximized={maximized}
      hidden={hidden}
      controls={controls}
      zoom={zoom}
      onFit={handleFit}
      onToggleMax={onToggleMax}
      onHoverChange={onHoverChange}
      headerExtra={headerExtra}
      overlay={legendOverlay}
      dataTestId="real-pane"
    >
      <div
        ref={host}
        className="board real-board"
        data-testid="real-board"
        data-status={st.sim.status}
        data-electrons={electronMode ? '1' : '0'}
      />
    </Pane>
  );
}
