import { useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent, FocusEvent, FormEvent, MouseEvent, PointerEvent } from 'react';
import {
  SMART_PANEL_CLOSE_DELAY_MS,
  createSmartPanelState,
  isPanelExpanded,
  reduceSmartPanel,
  shouldScheduleClose,
} from './smartPanelLogic';
import type { SmartPanelAction, SmartPanelState } from './smartPanelLogic';

function isTypingField(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return type !== 'range' && type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit';
  }
  return false;
}

export function useSmartPanel() {
  const panelRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef<SmartPanelState>(createSmartPanelState());
  const [expanded, setExpanded] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const selectTimerRef = useRef<number | null>(null);
  const lastPointerDownTsRef = useRef(0);
  const lastRailPointerTypeRef = useRef<string>('mouse');

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const clearSelectTimer = useCallback(() => {
    if (selectTimerRef.current !== null) {
      window.clearTimeout(selectTimerRef.current);
      selectTimerRef.current = null;
    }
  }, []);

  const blurIfCollapsed = useCallback((next: SmartPanelState, forceBlurButtons = false) => {
    if (isPanelExpanded(next)) return;
    const panel = panelRef.current;
    const active = document.activeElement;
    if (panel && active instanceof HTMLElement && panel.contains(active)) {
      if (forceBlurButtons || !isTypingField(active)) active.blur();
    }
  }, []);

  const dispatch = useCallback(
    (action: SmartPanelAction, forceBlurOnCollapse = false) => {
      const next = reduceSmartPanel(stateRef.current, action);
      stateRef.current = next;
      setExpanded(isPanelExpanded(next));
      setManualOpen(next.manualOpen);
      blurIfCollapsed(next, forceBlurOnCollapse);

      clearCloseTimer();
      if (shouldScheduleClose(next)) {
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null;
          const after = reduceSmartPanel(stateRef.current, { type: 'expireGrace' });
          stateRef.current = after;
          setExpanded(isPanelExpanded(after));
          setManualOpen(after.manualOpen);
          blurIfCollapsed(after);
        }, SMART_PANEL_CLOSE_DELAY_MS);
      }
    },
    [blurIfCollapsed, clearCloseTimer],
  );

  const syncHoverFromDom = useCallback(() => {
    const hovered = panelRef.current?.matches(':hover') ?? false;
    dispatch({ type: 'syncHover', hovered });
  }, [dispatch]);

  useEffect(() => {
    const onWindowPointerDown = (e: globalThis.PointerEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (e.target instanceof Node && panel.contains(e.target)) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && panel.contains(active) && !stateRef.current.manualOpen) {
        active.blur();
      }
      dispatch({ type: 'outsidePointerDown', isTouch: e.pointerType === 'touch' });
    };

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearSelectTimer();
        dispatch({ type: 'setSelectLock', active: false });
        dispatch({ type: 'setPointerLock', active: false });
        dispatch({ type: 'closeTouch' });
      }
    };

    window.addEventListener('pointerdown', onWindowPointerDown, true);
    window.addEventListener('keydown', onWindowKeyDown);
    return () => {
      clearCloseTimer();
      clearSelectTimer();
      window.removeEventListener('pointerdown', onWindowPointerDown, true);
      window.removeEventListener('keydown', onWindowKeyDown);
    };
  }, [clearCloseTimer, clearSelectTimer, dispatch]);

  const onPointerEnter = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return;
      dispatch({ type: 'pointerEnter' });
    },
    [dispatch],
  );

  const onPointerLeave = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return;
      dispatch({ type: 'pointerLeave' });
    },
    [dispatch],
  );

  const onPointerDownCapture = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return;
      lastPointerDownTsRef.current = performance.now();
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('select')) {
        clearSelectTimer();
        dispatch({ type: 'setSelectLock', active: true });
        return;
      }

      if (target?.closest('.smart-toggle-btn')) {
        return;
      }

      dispatch({ type: 'setPointerLock', active: true });
      const release = () => {
        window.removeEventListener('pointerup', release, true);
        window.removeEventListener('pointercancel', release, true);
        dispatch({ type: 'setPointerLock', active: false });
        syncHoverFromDom();
      };
      window.addEventListener('pointerup', release, true);
      window.addEventListener('pointercancel', release, true);
    },
    [clearSelectTimer, dispatch, syncHoverFromDom],
  );

  const onFocusCapture = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      const target = e.target;
      if (isTypingField(target)) {
        dispatch({ type: 'setTypingLock', active: true });
      }
      const fromPointer = performance.now() - lastPointerDownTsRef.current < 350;
      const focusVisible = target instanceof HTMLElement && target.matches(':focus-visible');
      if (!fromPointer || focusVisible) {
        dispatch({ type: 'keyboardFocusIn' });
      }
    },
    [dispatch],
  );

  const onBlurCapture = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      if (isTypingField(e.target)) {
        dispatch({ type: 'setTypingLock', active: false });
      }
      const nextTarget = e.relatedTarget as Node | null;
      if (!nextTarget && !e.currentTarget.contains(e.target) && stateRef.current.keyboardFocus) {
        e.currentTarget.querySelector<HTMLElement>('.smart-toggle-btn')?.focus();
        return;
      }
      if (!nextTarget || !e.currentTarget.contains(nextTarget)) {
        clearSelectTimer();
        dispatch({ type: 'focusOut' });
        syncHoverFromDom();
      }
    },
    [clearSelectTimer, dispatch, syncHoverFromDom],
  );

  const onChangeCapture = useCallback(
    (e: FormEvent<HTMLElement>) => {
      if (e.target instanceof HTMLSelectElement) {
        clearSelectTimer();
        selectTimerRef.current = window.setTimeout(() => {
          selectTimerRef.current = null;
          dispatch({ type: 'setSelectLock', active: false });
          syncHoverFromDom();
        }, 160);
      }
    },
    [clearSelectTimer, dispatch, syncHoverFromDom],
  );

  const onDragStartCapture = useCallback(
    (_e: DragEvent<HTMLElement>) => {
      dispatch({ type: 'setDragLock', active: true });
      const endDrag = () => {
        window.removeEventListener('dragend', endDrag, true);
        window.removeEventListener('drop', endDrag, true);
        dispatch({ type: 'setDragLock', active: false });
        syncHoverFromDom();
      };
      window.addEventListener('dragend', endDrag, true);
      window.addEventListener('drop', endDrag, true);
    },
    [dispatch, syncHoverFromDom],
  );

  const toggleManual = useCallback(() => {
    const wasManual = stateRef.current.manualOpen;
    dispatch({ type: 'toggleManual' }, wasManual);
  }, [dispatch]);

  const onTogglePointerDown = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    lastPointerDownTsRef.current = performance.now();
    e.stopPropagation();
  }, []);

  const onToggleClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      toggleManual();
    },
    [toggleManual],
  );

  const onRailPointerDown = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    lastRailPointerTypeRef.current = e.pointerType || 'mouse';
  }, []);

  const onRailClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (lastRailPointerTypeRef.current === 'touch' || e.detail === 0) {
        dispatch({ type: 'toggleTouch' });
      } else {
        toggleManual();
      }
    },
    [dispatch, toggleManual],
  );

  return {
    panelRef,
    expanded,
    manualOpen,
    toggleManual,
    panelProps: {
      ref: panelRef,
      'data-expanded': expanded ? 'true' : 'false',
      'data-manual': manualOpen ? 'true' : 'false',
      onPointerEnter,
      onPointerLeave,
      onPointerDownCapture,
      onFocusCapture,
      onBlurCapture,
      onChangeCapture,
      onDragStartCapture,
    },
    toggleButtonProps: {
      'aria-expanded': expanded,
      'aria-pressed': manualOpen,
      onPointerDown: onTogglePointerDown,
      onClick: onToggleClick,
    },
    railButtonProps: {
      onPointerDown: onRailPointerDown,
      onClick: onRailClick,
    },
  };
}
