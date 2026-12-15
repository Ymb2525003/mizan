'use client';

import { useId, useState } from 'react';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type FieldError = { id: string; name: string; message: string } | null;

/** Inline replacement for the browser's validation bubble: forms use noValidate and call check() on submit. */
export function useFieldError() {
  const id = useId();
  const [error, setError] = useState<FieldError>(null);
  return {
    error,
    /** Shows the first invalid field's message under it and focuses it; true when the form is valid. */
    check(form: HTMLFormElement) {
      const field = Array.from(form.elements).find(
        element => (element as Field).willValidate && !(element as Field).validity.valid
      ) as Field | undefined;
      if (!field) {
        setError(null);
        return true;
      }
      setError({ id: id + field.name, name: field.name, message: fieldMessage(field) });
      field.focus();
      return false;
    },
    /** Hides the message; as a form's onInput it also drops messages set with setCustomValidity. */
    clear(event?: { currentTarget: EventTarget | null }) {
      if (event?.currentTarget instanceof HTMLFormElement)
        for (const element of Array.from(event.currentTarget.elements))
          (element as Field).setCustomValidity?.('');
      setError(null);
    },
  };
}

/** The message names the field: a custom validity message set after other checks, else `data-error`, else "Enter <its label>". */
function fieldMessage(field: Field) {
  if (field.validity.customError) return field.validationMessage;
  if (field.dataset.error) return field.dataset.error;
  const label = (
    field.labels?.[0]?.textContent ||
    field.getAttribute('aria-label') ||
    field.name
  ).trim();
  return (
    (field instanceof HTMLSelectElement ? 'Choose ' : 'Enter ') +
    label.charAt(0).toLowerCase() +
    label.slice(1)
  );
}

/** aria props for the field named `name`. */
export const fieldProps = (error: FieldError, name: string) =>
  error?.name === name ? { 'aria-invalid': true, 'aria-describedby': error.id } : {};

export function FieldMessage({ error, name }: { error: FieldError; name: string }) {
  return error?.name === name ? (
    <span className="field-error" id={error.id} role="alert">
      {error.message}
    </span>
  ) : null;
}
