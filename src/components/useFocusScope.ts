import { useEffect, useRef, type RefObject } from 'react';

/** Keyboard containment and focus return for the funder's modal surfaces. */
export function useFocusScope(container: RefObject<HTMLElement | null>, active: boolean, dismiss: () => void) {
  const dismissRef = useRef(dismiss);
  useEffect(() => { dismissRef.current = dismiss; }, [dismiss]);
  useEffect(() => {
    if (!active || !container.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const surface = container.current;
    const targets = () => [...surface.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]')]
      .filter((el) => !el.closest('[inert]') && !el.hasAttribute('disabled') && el.getClientRects().length > 0);
    (targets()[0] ?? surface).focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        dismissRef.current();
      }
      if (e.key !== 'Tab') return;
      const items = targets();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first) { e.preventDefault(); surface.focus(); return; }
      if (!surface.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', key, true);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', key, true);
      if (previous?.isConnected && !previous.closest('[inert]')) previous.focus();
    };
  }, [active, container]);
}
