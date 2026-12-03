import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ResidentialBoard } from '../../board/residential/ResidentialBoard';
import type { ResPaletteItemId } from '../../board/residential/residentialRegistry';
import type { ViewControls, ZoomState } from '../../board/viewMath';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';
import type { ConductorRole, ResCompType } from '../../engine/residential/types';
import type { ContextMenuRequest } from '../../education/types';
import Pane from '../Pane';

interface Props {
  boardRef: RefObject<ResidentialBoard | null>;
  maximized: boolean;
  hidden?: boolean;
  showHeader?: boolean;
  onToggleMax: () => void;
  onEmptyFit: () => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
}

export default function ResidentialCanvasView({
  boardRef,
  maximized,
  hidden = false,
  showHeader = false,
  onToggleMax,
  onEmptyFit,
  onContextMenuReq,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ctxReqRef = useRef(onContextMenuReq);
  ctxReqRef.current = onContextMenuReq;
  const st = useResidentialStore();
  const [controls, setControls] = useState<ViewControls | null>(null);
  const [zoom, setZoom] = useState<ZoomState>({ pct: 100, canIn: true, canOut: false });

  useEffect(() => {
    const b = new ResidentialBoard(residentialStore);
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
  }, [boardRef, hidden]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain') as ResPaletteItemId;
    const p = boardRef.current?.clientToWorld(e.clientX, e.clientY);
    if (!raw || !p) return;
    if (raw.startsWith('wire:')) {
      const role = raw.slice(5) as ConductorRole;
      residentialStore.setActiveRole(role);
      residentialStore.addWire(p, 'straight');
    } else {
      residentialStore.addComp(raw as ResCompType, p);
    }
  };

  const handleFit = () => {
    if (!boardRef.current?.fit()) onEmptyFit();
  };

  const selAttr = st.sel.all
    ? 'all'
    : st.sel.comp ?? (st.sel.wire !== null ? `wire:${st.sel.wire}` : 'none');

  return (
    <Pane
      id="res"
      title="مخطط التركيبات الكهربائية السكنية (2D)"
      showHeader={showHeader}
      maximized={maximized}
      hidden={hidden}
      controls={controls}
      zoom={zoom}
      onFit={handleFit}
      onToggleMax={onToggleMax}
      onHoverChange={() => {}}
      dataTestId="res-pane"
    >
      <div
        ref={host}
        className="board"
        data-testid="residential-board"
        data-tool={st.tool}
        data-role={st.activeRole}
        data-gauge={st.activeGauge}
        data-comps={st.comps.length}
        data-wires={st.wires.length}
        data-sel={selAttr}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      />
    </Pane>
  );
}
