const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

function getCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

let csrfInitialized = false;

async function ensureCsrf(forceRefresh = false): Promise<string> {
  let token = getCookie('es_csrf');
  if (forceRefresh || !token || !csrfInitialized) {
    await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include', cache: 'no-store' });
    csrfInitialized = true;
    token = getCookie('es_csrf');
  }
  return token;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean; skipCsrfRetry?: boolean } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrf();
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const csrfToken = await ensureCsrf();
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
    });

    if (refreshRes.ok) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? ((await response.json()) as Record<string, unknown>)
    : {};

  // Auto-recover once if CSRF cookie rotated or expired
  if (
    response.status === 403 &&
    !options.skipCsrfRetry &&
    !['GET', 'HEAD', 'OPTIONS'].includes(method) &&
    typeof data.error === 'string' &&
    data.error.toLowerCase().includes('csrf')
  ) {
    await ensureCsrf(true);
    return apiRequest<T>(path, { ...options, skipCsrfRetry: true });
  }

  if (!response.ok) {
    const message =
      response.status === 413
        ? 'File is too large for the server limit (413). Ask Admin to set client_max_body_size 30M in Nginx.'
        : typeof data.error === 'string'
          ? data.error
          : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export function formatNgn(amount: number): string {
  return `NGN ${new Intl.NumberFormat('en-NG').format(amount)}`;
}

export async function uploadSlideFile(
  endpoint: '/admin/uploads/slide' | '/tutor/uploads/slide',
  file: File,
  meta?: { title?: string; subtitle?: string }
): Promise<{ url: string; originalName: string; sizeBytes: number; branded?: boolean }> {
  const formData = new FormData();
  formData.append('file', file);
  if (meta?.title) formData.append('title', meta.title);
  if (meta?.subtitle) formData.append('subtitle', meta.subtitle);
  return apiRequest<{ url: string; originalName: string; sizeBytes: number; branded?: boolean }>(
    endpoint,
    {
      method: 'POST',
      body: formData,
    }
  );
}

export async function uploadClassVideoFile(
  endpoint: '/admin/uploads/video' | '/tutor/uploads/video',
  file: File
): Promise<{
  url: string;
  originalName: string;
  sizeBytes: number;
  expiresAt: string;
  retentionHours: number;
}> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{
    url: string;
    originalName: string;
    sizeBytes: number;
    expiresAt: string;
    retentionHours: number;
  }>(endpoint, {
    method: 'POST',
    body: formData,
  });
}

export async function uploadSlideImageFile(
  endpoint: '/admin/uploads/image' | '/tutor/uploads/image' | '/student/uploads/assignment-screenshot',
  file: File
): Promise<{
  url: string;
  originalName: string;
  sizeBytes: number;
}> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{
    url: string;
    originalName: string;
    sizeBytes: number;
  }>(endpoint, {
    method: 'POST',
    body: formData,
  });
}
