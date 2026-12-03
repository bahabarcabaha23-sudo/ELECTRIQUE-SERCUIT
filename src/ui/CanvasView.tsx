import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Board } from '../board/Board';
import type { ViewControls, ZoomState } from '../board/viewMath';
import { store } from '../store';
import { useStore } from '../useStore';
import type { CompType } from '../engine/types';
import type { ContextMenuRequest } from '../education/types';
import Pane from './Pane';

interface Props {
  boardRef: RefObject<Board | null>;
  showHeader: boolean;
  maximized: boolean;
  hidden: boolean;
  onToggleMax: () => void;
  onEmptyFit: () => void;
  onHoverChange: (id: 'schem' | 'real' | null) => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
}

/** يستضيف لوحة PixiJS الخاصة بالمخطط داخل غلاف Pane موحد */
export default function CanvasView({
  boardRef,
  showHeader,
  maximized,
  hidden,
  onToggleMax,
  onEmptyFit,
  onHoverChange,
  onContextMenuReq,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const ctxReqRef = useRef(onContextMenuReq);
  ctxReqRef.current = onContextMenuReq;
  const st = useStore();
  const [controls, setControls] = useState<ViewControls | null>(null);
  const [zoom, setZoom] = useState<ZoomState>({ pct: 100, canIn: true, canOut: false });

  useEffect(() => {
    const b = new Board(store);
    let dead = false;
    let ready = false;
    b.onZoom = (pct, canIn, canOut) => {
      if (!dead) setZoom({ pct, canIn, canOut });
    };
    b.onContextMenuReq = (req) => ctxReqRef.current?.(req);
    b.init(host.current!).then(() => {
      ready = true;
      if (dead) {
        b.destroy();
        return;
      }
      boardRef.current = b;
      setControls(b);
      b.setPaused(hiddenRef.current);
    });
    return () => {
      dead = true;
      boardRef.current = null;
      setControls(null);
      if (ready) b.destroy();
    };
  }, [boardRef]);

  useEffect(() => {
    boardRef.current?.setPaused(hidden);
  }, [hidden, boardRef]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const t = e.dataTransfer.getData('text/plain') as CompType | 'wire' | 'wire-l';
    const p = boardRef.current?.clientToWorld(e.clientX, e.clientY);
    if (!t || !p) return;
    if (t === 'wire' || t === 'wire-l') store.addWire(p, t === 'wire-l' ? 'L' : 'straight');
    else store.addComp(t, p);
  };

  const handleFit = () => {
    if (!boardRef.current?.fit()) onEmptyFit();
  };

  const selAttr = st.sel.all ? 'all' : st.sel.comp ?? (st.sel.wire !== null ? `wire:${st.sel.wire}` : 'none');

  return (
    <Pane
      id="schem"
      title="المخطط الكهربائي"
      showHeader={showHeader}
      maximized={maximized}
      hidden={hidden}
      controls={controls}
      zoom={zoom}
      onFit={handleFit}
      onToggleMax={onToggleMax}
      onHoverChange={onHoverChange}
      dataTestId="schem-pane"
    >
      <div
        ref={host}
        className="board"
        data-testid="circuit-board"
        data-tool={st.tool}
        data-comps={st.comps.length}
        data-wires={st.wires.length}
        data-sel={selAttr}
        data-status={st.sim.status}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      />
    </Pane>
  );
}
