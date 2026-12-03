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
      const field = Array.from(form.elements).find(element => (element as Field).willValidate && !(element as Field).validity.valid) as Field | undefined;
      if (!field) { setError(null); return true; }
      const missing = field.validity.valueMissing || field.validity.patternMismatch;
      setError({ id: id + field.name, name: field.name, message: missing ? 'This field is required.' : field.validationMessage });
      field.focus();
      return false;
    },
    clear: () => setError(null),
  };
}

/** aria props for the field named `name`. */
export const fieldProps = (error: FieldError, name: string) =>
  error?.name === name ? { 'aria-invalid': true, 'aria-describedby': error.id } : {};

export function FieldMessage({ error, name }: { error: FieldError; name: string }) {
  return error?.name === name ? <span className="field-error" id={error.id} role="alert">{error.message}</span> : null;
}
