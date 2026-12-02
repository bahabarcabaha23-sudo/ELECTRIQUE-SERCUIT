import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { Board } from '../board/Board';
import { store } from '../store';
import type { CompType } from '../engine/types';
interface Props { boardRef: MutableRefObject<Board | null>; onZoom: (pct: number) => void }
/** يستضيف لوحة PixiJS داخل React */
export default function CanvasView({ boardRef, onZoom }: Props) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = new Board(store); let dead = false, ready = false; b.onZoom = onZoom;
    b.init(host.current!).then(() => { ready = true; if (dead) b.destroy(); else boardRef.current = b; });
    return () => { dead = true; boardRef.current = null; if (ready) b.destroy(); };
  }, []);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const t = e.dataTransfer.getData('text/plain') as CompType | 'wire' | 'wire-l', p = boardRef.current?.clientToWorld(e.clientX, e.clientY);
    if (!t || !p) return;
    if (t === 'wire' || t === 'wire-l') store.addWire(p, t === 'wire-l' ? 'L' : 'straight'); else store.addComp(t, p);
  };
  return <div ref={host} className="board" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} />;
}
