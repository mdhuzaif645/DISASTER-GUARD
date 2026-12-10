// In-memory auth token storage (never stored in localStorage/sessionStorage per security policy)
let memoryToken: string | null = null;

export function setApiAccessToken(token: string | null): void {
  memoryToken = token;
}

export function getApiAccessToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { isFormData?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (!options.isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach DisasterGuard server. Check your network connection — no data was transmitted.',
      'NETWORK_OFFLINE',
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || `Request failed with status ${response.status}`,
      data?.code || 'HTTP_ERROR',
    );
  }

  return data as T;
}
