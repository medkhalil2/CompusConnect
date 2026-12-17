export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static badRequest(code: string, message: string, details?: unknown): ApiError {
    return new ApiError(400, code, message, details);
  }
  static unauthorized(code: string, message = 'Authentication required'): ApiError {
    return new ApiError(401, code, message);
  }
  static forbidden(code: string, message = 'Forbidden'): ApiError {
    return new ApiError(403, code, message);
  }
  static notFound(code: string, message = 'Not found'): ApiError {
    return new ApiError(404, code, message);
  }
  static conflict(code: string, message: string): ApiError {
    return new ApiError(409, code, message);
  }
}
