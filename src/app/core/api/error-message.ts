/** The server's own explanation (`{ code, message }`) when it sent one, else a generic fallback for the user. */
export function apiErrorMessage(err: unknown, fallback = 'Please try again.'): string {
  const body = (err as { error?: { message?: unknown } } | null)?.error;
  return typeof body?.message === 'string' && body.message ? body.message : fallback;
}
