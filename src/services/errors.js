/*
 * The one error type that services throw. Screens choose a message by `code`
 * (errorMessages in lib/labels.js) and show `fields` beside the inputs.
 * `message` is for developers and must not contain personal information.
 */
export const errorStatus = {
  validation_failed: 422,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  contact_blocked: 409,
  guest_link_expired: 410,
  stale_record: 412,
  rate_limited: 429,
  server_error: 500,
  network_error: null,
  not_configured: null,
};

export class ServiceError extends Error {
  constructor(code, { message, fields = {}, requestId = null, cause } = {}) {
    super(message ?? code, { cause });
    this.name = "ServiceError";
    this.code = code;
    this.status = errorStatus[code] ?? null;
    this.fields = fields;
    this.requestId = requestId;
  }
}

export const isAbort = (error) => error?.name === "AbortError";
