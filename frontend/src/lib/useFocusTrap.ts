import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Trap keyboard focus within `ref` while `active` is true.
 * - Focuses the container on open.
 * - Cycles Tab / Shift+Tab inside it.
 * - Calls `onClose` on Escape.
 * No-op on the server / when inactive.
 */
export function useFocusTrap(
  ref: RefObject<any>,
  active: boolean,
  onClose?: () => void
) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const node = ref.current;
    if (!node) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const focusable = (): HTMLElement[] =>
      Array.from(
        node.querySelectorAll(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        ) as NodeListOf<HTMLElement>
      ).filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
      );

    const first = focusable()[0] ?? node;
    first.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    node.addEventListener('keydown', onKeyDown);
    return () => {
      node.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [active, ref, onClose]);
}
