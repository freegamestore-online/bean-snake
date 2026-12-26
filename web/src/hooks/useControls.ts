import { type PointerEvent, type RefObject, useEffect, useRef } from 'react';
import type { Dir } from '../lib/engine';
import type { Runner } from '../lib/runner';

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};
const SWIPE = 18; // pixels

export const toward = (dx: number, dy: number): Dir =>
  Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';

/** Keyboard, swipes, and pausing when the player looks away. */
export function useControls(runner: Runner, area: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const dir = KEYS[e.code];
      const onButton = e.target instanceof Element && e.target.closest('button, a') !== null;
      const toggles = e.code === 'KeyP' || ((e.code === 'Space' || e.code === 'Enter') && !onButton);
      if (!dir && !toggles) return;
      e.preventDefault();
      if (e.repeat) return;
      if (dir) runner.steer(dir);
      else runner.toggle();
    };
    const pause = () => runner.pause();
    const onHide = () => document.hidden && pause();
    // The topbar's rules and about panels take focus when they open.
    const onFocus = (e: FocusEvent) => e.target instanceof Element && e.target.closest('[role=dialog]') && pause();
    const still = (e: Event) => e.preventDefault();
    const box = area.current;
    addEventListener('keydown', onKey);
    addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onHide);
    document.addEventListener('focusin', onFocus);
    box?.addEventListener('touchmove', still, { passive: false });
    box?.addEventListener('contextmenu', still);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onHide);
      document.removeEventListener('focusin', onFocus);
      box?.removeEventListener('touchmove', still);
      box?.removeEventListener('contextmenu', still);
    };
  }, [runner, area]);

  // Keep the finger down and draw an L to turn twice.
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const lift = () => {
    swipe.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: PointerEvent) => {
      const from = swipe.current;
      if (from?.id !== e.pointerId) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      runner.steer(toward(dx, dy));
    },
    onPointerUp: lift,
    onPointerCancel: lift,
  };
}
