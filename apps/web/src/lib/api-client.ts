const API = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';
export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}
async function refreshToken(): Promise<string | null> {
  const response = await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' });
  if (!response.ok) return null;
  const body = await response.json();
  sessionStorage.setItem('access_token', body.data.accessToken);
  return body.data.accessToken;
}
export async function apiFetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('access_token') : null;
  const branch = typeof window !== 'undefined' ? localStorage.getItem('active_branch_id') : null;
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (branch) headers.set('x-branch-id', branch);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(`${API}${path}`, { ...init, headers, credentials: 'include' });
  if (response.status === 401 && retry) {
    const next = await refreshToken();
    if (next) return apiFetch<T>(path, init, false);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiClientError(
      Array.isArray(body?.error?.message)
        ? body.error.message.join(', ')
        : (body?.error?.message ?? 'Error de solicitud'),
      response.status,
      body?.error?.details,
    );
  return body as T;
}
export async function apiBlob(path: string): Promise<Blob> {
  const request = async (token: string | null) => {
    const branch = localStorage.getItem('active_branch_id');
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (branch) headers['x-branch-id'] = branch;
    return fetch(`${API}${path}`, { credentials: 'include', headers });
  };
  let response = await request(sessionStorage.getItem('access_token'));
  if (response.status === 401) {
    const token = await refreshToken();
    if (token) response = await request(token);
  }
  if (!response.ok) throw new ApiClientError('No se pudo generar el documento', response.status);
  return response.blob();
}
export function clearSession() {
  sessionStorage.removeItem('access_token');
  localStorage.removeItem('active_branch_id');
}
