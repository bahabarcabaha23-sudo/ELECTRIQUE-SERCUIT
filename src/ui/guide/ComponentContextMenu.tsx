import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getGuideEntry } from '../../education/guideRegistry';
import type { ContextMenuRequest } from '../../education/types';

interface Props {
  req: ContextMenuRequest;
  onClose: () => void;
  onExplain: (req: ContextMenuRequest) => void;
  onToggle?: () => void;
  onRotate?: () => void;
  onToggleCorner?: () => void;
  onDelete?: () => void;
}

export default function ComponentContextMenu({
  req,
  onClose,
  onExplain,
  onToggle,
  onRotate,
  onToggleCorner,
  onDelete,
}: Props) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: req.clientX,
    top: req.clientY,
  });

  const guide = getGuideEntry(req.domain, req.componentId);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setPos({
      left: Math.min(Math.max(pad, req.clientX), maxLeft),
      top: Math.min(Math.max(pad, req.clientY), maxTop),
    });
  }, [req.clientX, req.clientY]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onWindowChange = () => onClose();

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onWindowChange);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onWindowChange);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className="ctx-menu"
      style={{ left: pos.left, top: pos.top }}
      role="menu"
      aria-label={`قائمة أوامر ${req.label}`}
      data-testid="component-context-menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ctx-menu-head">
        {guide?.image && (
          <img
            src={guide.image}
            alt={req.label}
            className="ctx-menu-thumb"
            draggable={false}
          />
        )}
        <div className="ctx-menu-title">
          <b>{req.label}</b>
          {guide && <small className="ltr">{guide.componentNameEn}</small>}
        </div>
      </div>

      <button
        type="button"
        role="menuitem"
        className="ctx-menu-item ctx-menu-explain"
        data-testid="ctx-explain-comp"
        onClick={() => {
          onExplain(req);
          onClose();
        }}
      >
        <span>📘 شرح العنصر</span>
      </button>

      {(onToggle || onRotate || onToggleCorner || onDelete) && <div className="ctx-menu-sep" />}

      {req.hasToggle && onToggle && (
        <button
          type="button"
          role="menuitem"
          className="ctx-menu-item"
          data-testid="ctx-toggle-comp"
          onClick={() => {
            onToggle();
            onClose();
          }}
        >
          <span>⚡ تبديل الحالة (تشغيل / فصل)</span>
        </button>
      )}

      {req.kind === 'comp' && onRotate && (
        <button
          type="button"
          role="menuitem"
          className="ctx-menu-item"
          data-testid="ctx-rotate-comp"
          onClick={() => {
            onRotate();
            onClose();
          }}
        >
          <span>⟳ تدوير 90°</span>
        </button>
      )}

      {req.kind === 'wire' && onToggleCorner && (
        <button
          type="button"
          role="menuitem"
          className="ctx-menu-item"
          data-testid="ctx-corner-wire"
          onClick={() => {
            onToggleCorner();
            onClose();
          }}
        >
          <span>{req.isWireCorner ? '▭ تحويل إلى خط مستقيم' : '⌐ تحويل إلى زاوية قائمة'}</span>
        </button>
      )}

      {onDelete && (
        <button
          type="button"
          role="menuitem"
          className="ctx-menu-item danger"
          data-testid="ctx-delete-comp"
          onClick={() => {
            onDelete();
            onClose();
          }}
        >
          <span>🗑 حذف {req.kind === 'wire' ? 'السلك' : 'العنصر'}</span>
        </button>
      )}
    </div>
  );
}
