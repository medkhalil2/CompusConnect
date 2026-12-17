/** The server's machine-readable error code (`INVALID_CURRENT_PASSWORD`, `LAST_ADMIN`, …), when it sent one. */
export function apiErrorCode(err: unknown): string | undefined {
  const body = (err as { error?: { code?: unknown } } | null)?.error;
  return typeof body?.code === 'string' ? body.code : undefined;
}

/** The server's own explanation (`{ code, message }`) when it sent one, else a generic fallback for the user. */
export function apiErrorMessage(err: unknown, fallback = 'Please try again.'): string {
  const body = (err as { error?: { message?: unknown } } | null)?.error;
  return typeof body?.message === 'string' && body.message ? body.message : fallback;
}
