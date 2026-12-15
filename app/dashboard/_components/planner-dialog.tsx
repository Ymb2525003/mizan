'use client';

import { useEffect, useId, useRef, type MouseEvent, type ReactNode, type RefObject } from 'react';

/** Opens a native <dialog> as a modal (the browser keeps focus inside, Escape fires cancel) and gives focus back to the opener on close. */
export function useModal(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    // Native modals still let Tab leave for the browser's own bar, so wrap Tab inside the dialog.
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = Array.from(
        element.querySelectorAll<HTMLElement>(
          'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])'
        )
      ).filter(item => !item.matches(':disabled') && item.getClientRects().length > 0);
      if (!items.length) return;
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || !element.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    element.addEventListener('keydown', trap);
    return () => {
      element.removeEventListener('keydown', trap);
      element.close();
      queueMicrotask(() => {
        if (
          trigger instanceof HTMLElement &&
          trigger.isConnected &&
          !document.querySelector('dialog[open]')
        ) {
          trigger.focus({ preventScroll: true });
        }
      });
    };
  }, [dialog]);
}

/** Closes when the click lands on the backdrop, outside the dialog box. */
export function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>, close: () => void) {
  if (event.target !== event.currentTarget) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  if (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  )
    close();
}

export default function PlannerDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useModal(dialog);
  return (
    <dialog
      className="plan-dialog"
      ref={dialog}
      aria-modal="true"
      aria-labelledby={id}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => closeOnBackdrop(event, close)}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="week-collapse" aria-label="Close dialog" onClick={close}>
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
