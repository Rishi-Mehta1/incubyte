import type { ApiErrorResponse } from '../types/domain';
import { formatApiErrorMessage } from './errorMessages';
import { beginTrackedRequest } from './serverWakeState';
import type {
  AddSeatsRequest,
  AuthResponse,
  BookingListResponse,
  BookingResponse,
  BookTicketsRequest,
  CreateEventRequest,
  EventListResponse,
  EventResponse,
  HealthResponse,
  ListEventsQuery,
  LoginRequest,
  RegisterRequest,
  SearchEventsQuery,
  UpdateEventRequest,
} from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function resolveApiBaseUrl(
  env: Record<string, string | boolean | undefined> = import.meta.env,
): string {
  const raw =
    (typeof env.VITE_API_URL === 'string' && env.VITE_API_URL) ||
    (typeof env.VITE_API_BASE_URL === 'string' && env.VITE_API_BASE_URL) ||
    '';
  return raw.trim().replace(/\/+$/, '');
}

export function shouldUseMsw(
  env: Record<string, string | boolean | undefined> = import.meta.env,
): boolean {
  if (env.VITE_USE_MSW === 'true') return true;
  if (env.VITE_USE_MSW === 'false') return false;
  return resolveApiBaseUrl(env) === '';
}

export interface ApiClientConfig {
  baseUrl?: string;
  getToken?: () => string | null;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
  /** Track slow initial request (>3s) for sleeping free-tier hosts (defaults true on singleton). */
  trackWakeState?: boolean;
  wakeNoticeDelayMs?: number;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  auth?: boolean;
  /** Login returns 401 for bad credentials without triggering session expiry logout. */
  handleUnauthorized?: boolean;
}

function buildQueryString(query?: Record<string, string | number | boolean | undefined>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) return false;
  const err = (value as { error?: unknown }).error;
  if (typeof err !== 'object' || err === null) return false;
  return (
    typeof (err as { code?: unknown }).code === 'string' &&
    typeof (err as { message?: unknown }).message === 'string'
  );
}

const DEFAULT_LOCAL_API_URL = 'http://localhost:4000';

export function createApiClient(config: ApiClientConfig = {}) {
  const configuredBaseUrl = (config.baseUrl ?? resolveApiBaseUrl()).replace(/\/+$/, '');
  const baseUrl =
    configuredBaseUrl ||
    (import.meta.env.DEV && import.meta.env.MODE !== 'test' ? DEFAULT_LOCAL_API_URL : '');
  const fetchFn = config.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, query, auth = false, handleUnauthorized = true } = options;
    const relativeOrFull = `${baseUrl}${path}${buildQueryString(query)}`;
    const url = /^https?:\/\//i.test(relativeOrFull)
      ? relativeOrFull
      : new URL(
          relativeOrFull,
          typeof window !== 'undefined' &&
            window.location?.origin &&
            window.location.origin !== 'null'
            ? window.location.origin
            : 'http://localhost',
        ).toString();

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (auth) {
      const token = config.getToken?.() ?? null;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const finishTracked = config.trackWakeState
      ? beginTrackedRequest(config.wakeNoticeDelayMs)
      : null;

    let response: Response;
    try {
      response = await fetchFn(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      finishTracked?.(false);
      throw new ApiError(0, 'NETWORK_ERROR', formatApiErrorMessage('NETWORK_ERROR', 0));
    }

    finishTracked?.(true);

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    let parsed: unknown = null;
    if (contentType.includes('application/json')) {
      try {
        parsed = await response.json();
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      if (response.status === 401 && handleUnauthorized) {
        config.onUnauthorized?.();
      }

      if (isApiErrorResponse(parsed)) {
        throw new ApiError(
          response.status,
          parsed.error.code,
          formatApiErrorMessage(parsed.error.code, response.status, parsed.error.message),
        );
      }

      throw new ApiError(
        response.status,
        'HTTP_ERROR',
        formatApiErrorMessage('HTTP_ERROR', response.status, response.statusText),
      );
    }

    return parsed as T;
  }

  return {
    getHealth(): Promise<HealthResponse> {
      return request<HealthResponse>('/api/health');
    },

    registerUser(payload: RegisterRequest): Promise<AuthResponse> {
      return request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: payload,
        handleUnauthorized: false,
      });
    },

    loginUser(payload: LoginRequest): Promise<AuthResponse> {
      return request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: payload,
        handleUnauthorized: false,
      });
    },

    listEvents(query?: ListEventsQuery): Promise<EventListResponse> {
      return request<EventListResponse>('/api/events', {
        query: query ? { includePast: query.includePast } : undefined,
      });
    },

    searchEvents(query: SearchEventsQuery): Promise<EventListResponse> {
      return request<EventListResponse>('/api/events/search', {
        query: {
          name: query.name,
          venue: query.venue,
          category: query.category,
          from: query.from,
          to: query.to,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          includePast: query.includePast,
        },
      });
    },

    getEventById(id: string): Promise<EventResponse> {
      return request<EventResponse>(`/api/events/${encodeURIComponent(id)}`);
    },

    createEvent(payload: CreateEventRequest): Promise<EventResponse> {
      return request<EventResponse>('/api/events', {
        method: 'POST',
        body: payload,
        auth: true,
      });
    },

    updateEvent(id: string, payload: UpdateEventRequest): Promise<EventResponse> {
      return request<EventResponse>(`/api/events/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
        auth: true,
      });
    },

    deleteEvent(id: string): Promise<void> {
      return request<void>(`/api/events/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        auth: true,
      });
    },

    bookEventTickets(id: string, payload: BookTicketsRequest): Promise<BookingResponse> {
      return request<BookingResponse>(`/api/events/${encodeURIComponent(id)}/book`, {
        method: 'POST',
        body: payload,
        auth: true,
      });
    },

    addEventSeats(id: string, payload: AddSeatsRequest): Promise<EventResponse> {
      return request<EventResponse>(`/api/events/${encodeURIComponent(id)}/add-seats`, {
        method: 'POST',
        body: payload,
        auth: true,
      });
    },

    getMyBookings(): Promise<BookingListResponse> {
      return request<BookingListResponse>('/api/bookings/me', {
        auth: true,
      });
    },

    cancelBooking(id: string): Promise<BookingResponse> {
      return request<BookingResponse>(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        auth: true,
      });
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

let tokenProvider: () => string | null = () => null;
let unauthorizedHandler: () => void = () => {};

/** Connect AuthProvider state to the shared singleton apiClient. */
export function configureApiAuth(options: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}) {
  tokenProvider = options.getToken;
  unauthorizedHandler = options.onUnauthorized;
}

export const apiClient = createApiClient({
  getToken: () => tokenProvider(),
  onUnauthorized: () => unauthorizedHandler(),
  trackWakeState: true,
});
