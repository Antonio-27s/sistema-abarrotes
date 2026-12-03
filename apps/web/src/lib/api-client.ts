const API = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

type ApiErrorOptions = {
  code?: string;
  details?: unknown;
  requestId?: string;
  path?: string;
  method?: string;
  timestamp?: string;
  cause?: unknown;
};

export class ApiClientError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;
  readonly path?: string;
  readonly method?: string;
  readonly timestamp?: string;
  readonly cause?: unknown;

  constructor(
    message: string,
    public status: number,
    options: ApiErrorOptions = {},
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = options.code ?? `HTTP_${status}`;
    this.details = options.details;
    this.requestId = options.requestId;
    this.path = options.path;
    this.method = options.method;
    this.timestamp = options.timestamp;
    this.cause = options.cause;
  }
}

type ParsedResponse = {
  body: unknown;
  rawText: string;
  isJson: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const messages = value.filter((item): item is string => typeof item === 'string' && !!item.trim());
    if (messages.length) return messages.join(' · ');
  }
  return undefined;
}

function snippet(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 240);
}

async function readResponse(response: Response): Promise<ParsedResponse> {
  const rawText = await response.text();
  if (!rawText) return { body: null, rawText, isJson: true };
  try {
    return { body: JSON.parse(rawText) as unknown, rawText, isJson: true };
  } catch {
    return { body: null, rawText, isJson: false };
  }
}

function responseRequestId(response: Response, body: unknown): string | undefined {
  const fromHeader = response.headers.get('x-request-id');
  if (fromHeader) return fromHeader;
  const payload = isRecord(body) ? body : undefined;
  const meta = isRecord(payload?.meta) ? payload.meta : undefined;
  return typeof meta?.requestId === 'string' ? meta.requestId : undefined;
}

function buildHttpError(
  response: Response,
  path: string,
  method: string,
  parsed: ParsedResponse,
): ApiClientError {
  const payload = isRecord(parsed.body) ? parsed.body : undefined;
  const errorBody = isRecord(payload?.error) ? payload.error : undefined;
  const meta = isRecord(payload?.meta) ? payload.meta : undefined;
  const serverMessage = asText(errorBody?.message);
  const rawSnippet = snippet(parsed.rawText);
  let message = serverMessage;

  if (!message && !parsed.isJson && rawSnippet) {
    message = `La API respondió HTTP ${response.status} en ${method} ${path}: ${rawSnippet}`;
  }
  if (!message) {
    message = `La solicitud ${method} ${path} falló con HTTP ${response.status}${
      response.statusText ? ` ${response.statusText}` : ''
    }`;
  }
  if (response.status === 404 && !serverMessage) {
    message += '. Revisa API_URL y que la ruta exista en la API';
  }

  return new ApiClientError(message, response.status, {
    code: typeof errorBody?.code === 'string' ? errorBody.code : `HTTP_${response.status}`,
    details: errorBody?.details,
    requestId: responseRequestId(response, parsed.body),
    path,
    method,
    timestamp: typeof meta?.timestamp === 'string' ? meta.timestamp : undefined,
  });
}

function buildNetworkError(path: string, method: string, cause: unknown): ApiClientError {
  return new ApiClientError(
    `No se pudo conectar con la API en ${API}${path}. Revisa que el servicio esté activo y que API_URL sea correcta`,
    0,
    { code: 'API_UNREACHABLE', path, method, cause },
  );
}

function buildInvalidResponseError(
  response: Response,
  path: string,
  method: string,
  parsed: ParsedResponse,
): ApiClientError {
  const rawSnippet = snippet(parsed.rawText);
  return new ApiClientError(
    `La API respondió HTTP ${response.status} con un formato no JSON en ${method} ${path}${
      rawSnippet ? `: ${rawSnippet}` : ''
    }`,
    response.status,
    {
      code: 'INVALID_API_RESPONSE',
      requestId: responseRequestId(response, parsed.body),
      path,
      method,
    },
  );
}

function logApiFailure(error: ApiClientError): void {
  const context = {
    code: error.code,
    status: error.status,
    method: error.method,
    path: error.path,
    requestId: error.requestId,
    message: error.message,
    details: error.details,
    timestamp: error.timestamp,
  };
  if (error.cause) console.error('[api-client] Error de conexión', context, error.cause);
  else console.error('[api-client] Error de API', context);
}

async function refreshToken(): Promise<string | null> {
  const path = '/auth/refresh';
  const method = 'POST';
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { method, credentials: 'include' });
  } catch (cause) {
    logApiFailure(buildNetworkError(path, method, cause));
    return null;
  }

  const parsed = await readResponse(response);
  if (!response.ok) {
    if (response.status !== 401) logApiFailure(buildHttpError(response, path, method, parsed));
    return null;
  }
  if (!parsed.isJson) {
    logApiFailure(buildInvalidResponseError(response, path, method, parsed));
    return null;
  }

  const payload = isRecord(parsed.body) ? parsed.body : undefined;
  const data = isRecord(payload?.data) ? payload.data : undefined;
  if (typeof data?.accessToken !== 'string') {
    console.error('[api-client] La respuesta de refresh no contiene accessToken', {
      requestId: responseRequestId(response, parsed.body),
    });
    return null;
  }

  if (typeof window !== 'undefined') sessionStorage.setItem('access_token', data.accessToken);
  return data.accessToken;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('access_token') : null;
  const branch = typeof window !== 'undefined' ? localStorage.getItem('active_branch_id') : null;
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (branch) headers.set('x-branch-id', branch);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, headers, credentials: 'include' });
  } catch (cause) {
    const error = buildNetworkError(path, method, cause);
    logApiFailure(error);
    throw error;
  }

  if (response.status === 401 && retry) {
    const next = await refreshToken();
    if (next) return apiFetch<T>(path, init, false);
  }
  if (response.status === 204) return undefined as T;

  const parsed = await readResponse(response);
  if (!response.ok) {
    const error = buildHttpError(response, path, method, parsed);
    logApiFailure(error);
    throw error;
  }
  if (!parsed.isJson) {
    const error = buildInvalidResponseError(response, path, method, parsed);
    logApiFailure(error);
    throw error;
  }
  return parsed.body as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const method = 'GET';
  const request = async (token: string | null) => {
    const branch = localStorage.getItem('active_branch_id');
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (branch) headers['x-branch-id'] = branch;
    return fetch(`${API}${path}`, { credentials: 'include', headers });
  };

  let response: Response;
  try {
    response = await request(sessionStorage.getItem('access_token'));
  } catch (cause) {
    const error = buildNetworkError(path, method, cause);
    logApiFailure(error);
    throw error;
  }

  if (response.status === 401) {
    const token = await refreshToken();
    if (token) {
      try {
        response = await request(token);
      } catch (cause) {
        const error = buildNetworkError(path, method, cause);
        logApiFailure(error);
        throw error;
      }
    }
  }

  if (!response.ok) {
    const error = buildHttpError(response, path, method, await readResponse(response));
    logApiFailure(error);
    throw error;
  }
  return response.blob();
}

const reportedErrors = new WeakSet<object>();

export function errorMessage(error: unknown, fallback = 'Error inesperado'): string {
  if (error instanceof ApiClientError) {
    const needsReference =
      error.requestId && (error.status === 0 || error.status >= 500 || error.code === 'INVALID_API_RESPONSE');
    return needsReference ? `${error.message} (requestId: ${error.requestId})` : error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function reportError(error: unknown, context: string, fallback = 'Error inesperado'): string {
  const message = errorMessage(error, fallback);
  if (error instanceof ApiClientError) return message;

  if (error instanceof Error) {
    if (!reportedErrors.has(error)) {
      console.error(`[${context}] ${message}`, error);
      reportedErrors.add(error);
    }
  } else {
    console.error(`[${context}] ${message}`, error);
  }
  return message;
}

export function clearSession() {
  sessionStorage.removeItem('access_token');
  localStorage.removeItem('active_branch_id');
}
