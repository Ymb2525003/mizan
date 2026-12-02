'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

export default function PlannerDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      element.close();
      queueMicrotask(() => {
        if (trigger instanceof HTMLElement && trigger.isConnected && !document.querySelector('dialog[open]')) {
          trigger.focus({ preventScroll: true });
        }
      });
    };
  }, []);
  return <dialog className="plan-dialog" ref={dialog} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
    }}>
    <header><h2 id={id}>{title}</h2><button type="button" className="week-collapse" aria-label="Close dialog" onClick={close}>×</button></header>
    {children}
  </dialog>;
}
