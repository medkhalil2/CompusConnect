import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Accepts an empty value (pair with `Validators.required` when a value is mandatory) or an absolute http(s) URL. */
export function httpUrl(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return { url: true };
  try {
    const { protocol } = new URL(value.trim());
    return protocol === 'http:' || protocol === 'https:' ? null : { url: true };
  } catch {
    return { url: true };
  }
}

/** On the end-date control: the end must fall after the start, mirroring the server's `INVALID_DATE_RANGE`. */
export function endAfterStart(startKey: string) {
  return (control: AbstractControl): ValidationErrors | null => {
    const start = control.parent?.get(startKey)?.value;
    const end = control.value;
    if (!start || !end) return null;
    return new Date(end).getTime() > new Date(start).getTime() ? null : { dateRange: true };
  };
}
