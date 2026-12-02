import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SMART_PANEL_CLOSE_DELAY_MS,
  createSmartPanelState,
  isPanelExpanded,
  reduceSmartPanel,
  shouldScheduleClose,
} from './smartPanelLogic';

test('smart panel starts collapsed and opens/closes with cancelable grace period', () => {
  assert.ok(SMART_PANEL_CLOSE_DELAY_MS >= 150 && SMART_PANEL_CLOSE_DELAY_MS <= 250);

  let s = createSmartPanelState();
  assert.equal(isPanelExpanded(s), false);
  assert.equal(shouldScheduleClose(s), false);

  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), false);

  // Leaving keeps graceOpen true and requests close scheduling
  s = reduceSmartPanel(s, { type: 'pointerLeave' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), true);

  // Re-entering before timer expires cancels close scheduling
  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), false);

  // Leaving and expiring grace collapses panel
  s = reduceSmartPanel(s, { type: 'pointerLeave' });
  assert.equal(shouldScheduleClose(s), true);
  s = reduceSmartPanel(s, { type: 'expireGrace' });
  assert.equal(isPanelExpanded(s), false);
});

test('manual expand/collapse button integrates smoothly with automatic hover', () => {
  let s = createSmartPanelState();

  // Manual expand when collapsed keeps panel open even after outside click / pointerLeave
  s = reduceSmartPanel(s, { type: 'toggleManual' });
  assert.equal(s.manualOpen, true);
  assert.equal(isPanelExpanded(s), true);
  s = reduceSmartPanel(s, { type: 'outsidePointerDown', isTouch: false });
  assert.equal(isPanelExpanded(s), true);

  // Hovering and manually collapsing while cursor is still inside collapses immediately without instant re-open
  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  assert.equal(isPanelExpanded(s), true);
  s = reduceSmartPanel(s, { type: 'toggleManual' });
  assert.equal(s.manualOpen, false);
  assert.equal(s.hoverSuppressed, true);
  assert.equal(isPanelExpanded(s), false);

  // Moving pointer out clears suppression so next hover opens automatically again
  s = reduceSmartPanel(s, { type: 'pointerLeave' });
  assert.equal(s.hoverSuppressed, false);
  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(s.manualOpen, false);

  // Clicking manual toggle while hover-open pins/maximizes it
  s = reduceSmartPanel(s, { type: 'toggleManual' });
  assert.equal(s.manualOpen, true);
  s = reduceSmartPanel(s, { type: 'pointerLeave' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), false);
});

test('smart panel stays open during drag & drop, select dropdown, slider pointer lock, and typing', () => {
  let s = createSmartPanelState();
  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  s = reduceSmartPanel(s, { type: 'setDragLock', active: true });
  s = reduceSmartPanel(s, { type: 'pointerLeave' });

  // While dragging onto canvas, panel must not schedule close or collapse
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), false);
  s = reduceSmartPanel(s, { type: 'expireGrace' });
  assert.equal(isPanelExpanded(s), true);

  // After drop, close can be scheduled
  s = reduceSmartPanel(s, { type: 'setDragLock', active: false });
  assert.equal(shouldScheduleClose(s), true);
  s = reduceSmartPanel(s, { type: 'expireGrace' });
  assert.equal(isPanelExpanded(s), false);

  // Native select dropdown open prevents collapse on pointerLeave
  s = reduceSmartPanel(s, { type: 'pointerEnter' });
  s = reduceSmartPanel(s, { type: 'setSelectLock', active: true });
  s = reduceSmartPanel(s, { type: 'pointerLeave' });
  assert.equal(shouldScheduleClose(s), false);
  assert.equal(isPanelExpanded(s), true);

  // Closing select when hovered=false allows grace close
  s = reduceSmartPanel(s, { type: 'setSelectLock', active: false });
  assert.equal(shouldScheduleClose(s), true);
  s = reduceSmartPanel(s, { type: 'expireGrace' });
  assert.equal(isPanelExpanded(s), false);

  // Typing and pointer slider locks also hold panel open
  s = reduceSmartPanel(s, { type: 'setTypingLock', active: true });
  assert.equal(isPanelExpanded(s), true);
  s = reduceSmartPanel(s, { type: 'setTypingLock', active: false });
  s = reduceSmartPanel(s, { type: 'setPointerLock', active: true });
  assert.equal(isPanelExpanded(s), true);
  s = reduceSmartPanel(s, { type: 'setPointerLock', active: false });
  assert.equal(shouldScheduleClose(s), true);
});

test('smart panel supports keyboard focus and touch toggle independently', () => {
  let s = createSmartPanelState();

  s = reduceSmartPanel(s, { type: 'keyboardFocusIn' });
  assert.equal(isPanelExpanded(s), true);
  assert.equal(shouldScheduleClose(s), false);

  s = reduceSmartPanel(s, { type: 'focusOut' });
  assert.equal(shouldScheduleClose(s), true);
  s = reduceSmartPanel(s, { type: 'expireGrace' });
  assert.equal(isPanelExpanded(s), false);

  // Touch tap toggles open/closed, outside touch closes
  s = reduceSmartPanel(s, { type: 'toggleTouch' });
  assert.equal(isPanelExpanded(s), true);
  s = reduceSmartPanel(s, { type: 'outsidePointerDown', isTouch: true });
  assert.equal(isPanelExpanded(s), false);
});
