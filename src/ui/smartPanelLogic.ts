export const SMART_PANEL_CLOSE_DELAY_MS = 200;

export interface SmartPanelState {
  hovered: boolean;
  hoverSuppressed: boolean;
  manualOpen: boolean;
  keyboardFocus: boolean;
  typingLock: boolean;
  selectLock: boolean;
  pointerLock: boolean;
  dragLock: boolean;
  touchOpen: boolean;
  graceOpen: boolean;
}

export function createSmartPanelState(): SmartPanelState {
  return {
    hovered: false,
    hoverSuppressed: false,
    manualOpen: false,
    keyboardFocus: false,
    typingLock: false,
    selectLock: false,
    pointerLock: false,
    dragLock: false,
    touchOpen: false,
    graceOpen: false,
  };
}

export function hasActiveHold(s: SmartPanelState): boolean {
  return (
    s.manualOpen ||
    s.hovered ||
    s.keyboardFocus ||
    s.typingLock ||
    s.selectLock ||
    s.pointerLock ||
    s.dragLock ||
    s.touchOpen
  );
}

export function isPanelExpanded(s: SmartPanelState): boolean {
  return hasActiveHold(s) || s.graceOpen;
}

export function shouldScheduleClose(s: SmartPanelState): boolean {
  return s.graceOpen && !hasActiveHold(s);
}

export type SmartPanelAction =
  | { type: 'pointerEnter' }
  | { type: 'pointerLeave' }
  | { type: 'syncHover'; hovered: boolean }
  | { type: 'toggleManual' }
  | { type: 'keyboardFocusIn' }
  | { type: 'focusOut' }
  | { type: 'setTypingLock'; active: boolean }
  | { type: 'setSelectLock'; active: boolean }
  | { type: 'setPointerLock'; active: boolean }
  | { type: 'setDragLock'; active: boolean }
  | { type: 'toggleTouch' }
  | { type: 'closeTouch' }
  | { type: 'outsidePointerDown'; isTouch: boolean }
  | { type: 'expireGrace' };

export function reduceSmartPanel(s: SmartPanelState, action: SmartPanelAction): SmartPanelState {
  switch (action.type) {
    case 'pointerEnter':
      if (s.hoverSuppressed) return s;
      return { ...s, hovered: true, graceOpen: !s.manualOpen };

    case 'pointerLeave':
      return {
        ...s,
        hovered: false,
        hoverSuppressed: false,
        graceOpen: !s.manualOpen && isPanelExpanded(s),
      };

    case 'syncHover':
      if (s.hoverSuppressed && action.hovered) return s;
      return {
        ...s,
        hovered: action.hovered,
        hoverSuppressed: action.hovered ? s.hoverSuppressed : false,
        graceOpen: action.hovered && !s.manualOpen ? true : s.graceOpen,
      };

    case 'toggleManual': {
      if (!s.manualOpen) {
        return {
          ...s,
          manualOpen: true,
          hoverSuppressed: false,
          touchOpen: false,
          graceOpen: false,
        };
      }
      return {
        ...s,
        manualOpen: false,
        hoverSuppressed: s.hovered,
        hovered: false,
        keyboardFocus: false,
        pointerLock: false,
        selectLock: false,
        touchOpen: false,
        graceOpen: false,
      };
    }

    case 'keyboardFocusIn':
      if (s.hoverSuppressed) return s;
      return { ...s, keyboardFocus: true, graceOpen: !s.manualOpen };

    case 'focusOut':
      return {
        ...s,
        keyboardFocus: false,
        typingLock: false,
        selectLock: false,
      };

    case 'setTypingLock':
      return {
        ...s,
        typingLock: action.active,
        graceOpen: action.active && !s.manualOpen ? true : s.graceOpen,
      };

    case 'setSelectLock':
      return {
        ...s,
        selectLock: action.active,
        graceOpen: action.active && !s.manualOpen ? true : s.graceOpen,
      };

    case 'setPointerLock':
      return {
        ...s,
        pointerLock: action.active,
        graceOpen: action.active && !s.manualOpen ? true : s.graceOpen,
      };

    case 'setDragLock':
      return {
        ...s,
        dragLock: action.active,
        graceOpen: action.active && !s.manualOpen ? true : s.graceOpen,
      };

    case 'toggleTouch': {
      const next = !s.touchOpen;
      return {
        ...s,
        touchOpen: next,
        hovered: false,
        hoverSuppressed: false,
        graceOpen: false,
      };
    }

    case 'closeTouch':
      return {
        ...s,
        touchOpen: false,
        graceOpen: false,
      };

    case 'outsidePointerDown':
      return {
        ...s,
        hovered: false,
        hoverSuppressed: false,
        keyboardFocus: false,
        typingLock: false,
        selectLock: false,
        pointerLock: false,
        touchOpen: action.isTouch ? false : s.touchOpen,
        graceOpen: false,
      };

    case 'expireGrace':
      if (hasActiveHold(s)) return s;
      return { ...s, graceOpen: false };
  }
}
