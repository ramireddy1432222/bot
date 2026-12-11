/**
 * The app's client for the BotsPlanet Express backend: the React Native
 * stand-in for the web app's axios `api` instance.
 *
 * Same call shape as axios (`api.request({ method, url, params, data, headers,
 * responseType })` → `{ status, data }`), and a failed call throws an
 * `ApiRequestError` whose `response` is `{ status, data }`, so code ported from
 * the web app reads errors the same way.
 *
 * Requests go to `${EXPO_PUBLIC_API_URL}/api<url>`, e.g. `/admin/doc-intel/generics`
 * → `https://api.example.com/api/admin/doc-intel/generics`.
 */

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = API_URL ? `${API_URL}/api` : '';

const TIMEOUT_MS = 30000;

/**
 * The signed-in user's token, sent as `Authorization: Bearer …`. Set it when
 * the sign-in API is connected (lib/session.ts only keeps a signed-in flag for
 * now). On web, cookies are sent too.
 */
let authToken: string | null = null;
export const setApiAuthToken = (token: string | null) => {
  authToken = token;
};

/** The admin's Department dropdown choice, sent as `x-department-id` so the server filters by it. */
let departmentId: string | null = null;
export const setApiDepartmentId = (id: string | null) => {
  departmentId = id;
};

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export type ApiRequest = {
  method: HttpMethod;
  /** Path under /api, starting with "/". */
  url: string;
  params?: QueryParams;
  /** Sent as JSON, or as multipart when it's a FormData. */
  data?: unknown;
  headers?: Record<string, string>;
  /** 'blob' reads a successful answer as a Blob (downloads); errors are still read as JSON. */
  responseType?: 'json' | 'blob';
  timeout?: number;
  signal?: AbortSignal;
};

export type ApiResponse<T> = { status: number; data: T };

/** A failed request. `response` is missing when the server couldn't be reached. */
export class ApiRequestError extends Error {
  response?: { status: number; data: unknown };
  code?: string;

  constructor(message: string, response?: { status: number; data: unknown }, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.response = response;
    this.code = code;
  }
}

/** True once EXPO_PUBLIC_API_URL is set, so calls can reach the server. */
export const isApiConfigured = () => !!API_BASE;

/** The full address of an API path, with its query string. */
export function apiUrl(url: string, params?: QueryParams) {
  if (!API_BASE) {
    throw new ApiRequestError("The server address isn't set up yet. Set EXPO_PUBLIC_API_URL and restart the app.");
  }
  const query = Object.entries(params ?? {})
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_BASE}${url}${query ? `?${query}` : ''}`;
}

/** The headers every request carries: Accept, the token once signed in, and the picked department. */
export function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    Accept: 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : null),
    ...(departmentId ? { 'x-department-id': departmentId } : null),
    ...extra,
  };
}

/** A response body as JSON when it says it is, else as text (null when empty). */
async function readBody(res: Response): Promise<unknown> {
  if (/json/i.test(res.headers.get('content-type') ?? '')) return res.json().catch(() => null);
  const text = await res.text().catch(() => '');
  return text || null;
}

async function request<T>({ method, url, params, data, headers, responseType = 'json', timeout = TIMEOUT_MS, signal }: ApiRequest): Promise<ApiResponse<T>> {
  const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    let res: Response;
    try {
      res = await fetch(apiUrl(url, params), {
        method: method.toUpperCase(),
        // No Content-Type for FormData: fetch adds the multipart boundary itself.
        headers: apiHeaders({ ...(data !== undefined && !isForm ? { 'Content-Type': 'application/json' } : null), ...headers }),
        body: data === undefined ? undefined : isForm ? (data as FormData) : JSON.stringify(data),
        credentials: 'include',
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof ApiRequestError) throw err;
      throw new ApiRequestError(
        timedOut
          ? 'The server took too long to answer. Please try again.'
          : signal?.aborted
            ? 'The request was cancelled.'
            : "Couldn't reach the server. Check your connection and try again.",
        undefined,
        timedOut ? 'ECONNABORTED' : signal?.aborted ? 'ERR_CANCELED' : undefined,
      );
    }

    if (!res.ok) {
      throw new ApiRequestError(`Request failed with status ${res.status} (${method.toUpperCase()} ${url})`, {
        status: res.status,
        data: await readBody(res),
      });
    }
    const body = responseType === 'blob' ? await res.blob() : res.status === 204 ? null : await readBody(res);
    return { status: res.status, data: body as T };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const api = { request };
