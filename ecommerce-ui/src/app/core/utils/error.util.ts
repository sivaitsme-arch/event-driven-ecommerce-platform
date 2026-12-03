import { HttpErrorResponse } from '@angular/common/http';

export function extractErrorMessage(err: unknown, fallback = 'Request failed'): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }
  const body = err.error;
  if (body && typeof body === 'object') {
    if (typeof body.detail === 'string' && body.detail.trim()) {
      if (body.errors && typeof body.errors === 'object') {
        const fieldErrors = Object.entries(body.errors)
          .map(([field, msg]) => `${field}: ${msg}`)
          .join('; ');
        return fieldErrors || body.detail;
      }
      return body.detail;
    }
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  }
  if (typeof body === 'string' && body.trim()) {
    return body;
  }
  if (err.status === 0) {
    return 'Unable to reach API Gateway at http://localhost:8090';
  }
  return `${fallback} (HTTP ${err.status})`;
}
