// One error type for every broken business rule.
// `code` is machine-readable (callers check it); `message` is for humans.
export const ErrorCodes = Object.freeze({
  VALIDATION: 'VALIDATION',
  NOT_FOUND: 'NOT_FOUND',
  SOLD_OUT: 'SOLD_OUT',
  INVALID_STATE: 'INVALID_STATE',
});

export class DomainError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}
