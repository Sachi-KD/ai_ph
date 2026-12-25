/** An expected failure that is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const notFound = () => new AppError(404, "NOT_FOUND", "Not found.");
export const forbidden = () =>
  new AppError(403, "FORBIDDEN", "Your role does not allow this action.");
