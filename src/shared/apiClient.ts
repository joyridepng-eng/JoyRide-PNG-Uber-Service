import type { AuthSession, PortalClient } from './syncContract';

export interface TokenStorageAdapter {
  getSession(): Promise<AuthSession | null> | AuthSession | null;
  setSession(session: AuthSession | null): Promise<void> | void;
}

export interface ApiClientConfig {
  baseUrl: string;
  portal: PortalClient;
  storage: TokenStorageAdapter;
  refreshEndpoint?: string; // default: /api/auth/refresh
  onSessionExpired?: () => void;
}

export function createApiClient(config: ApiClientConfig) {
  const refreshUrl = config.refreshEndpoint ?? '/api/auth/refresh';
  let refreshPromise: Promise<AuthSession | null> | null = null;

  async function refreshSession(): Promise<AuthSession | null> {
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      const current = await config.storage.getSession();
      if (!current?.refreshToken) {
        await config.storage.setSession(null);
        config.onSessionExpired?.();
        return null;
      }

      const res = await fetch(`${config.baseUrl}${refreshUrl}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-JoyRide-Portal': config.portal,
        },
        body: JSON.stringify({ refresh_token: current.refreshToken }),
      });

      if (!res.ok) {
        await config.storage.setSession(null);
        config.onSessionExpired?.();
        return null;
      }

      const data = await res.json();
      const next: AuthSession = {
        ...current,
        accessToken: data.access_token ?? data.token ?? current.accessToken,
        refreshToken: data.refresh_token ?? current.refreshToken,
        tv: data.tv ?? current.tv,
        expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : current.expiresAt,
      };
      await config.storage.setSession(next);
      return next;
    })().finally(() => {
      refreshPromise = null;
    });

    return refreshPromise;
  }

  async function request<T>(
    path: string,
    init: RequestInit & { idempotencyKey?: string; _retry?: boolean } = {}
  ): Promise<T> {
    const session = await config.storage.getSession();
    const headers = new Headers(init.headers ?? {});
    headers.set('X-JoyRide-Portal', config.portal);

    if (session?.accessToken) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    if (init.idempotencyKey) {
      headers.set('Idempotency-Key', init.idempotencyKey);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${config.baseUrl}${path}`, { ...init, headers });

    if (res.status === 401 && !init._retry) {
      const refreshed = await refreshSession();
      if (refreshed?.accessToken) {
        return request<T>(path, { ...init, _retry: true });
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`API ${res.status} on ${path}: ${text}`);
    }

    return res.json() as Promise<T>;
  }

  return { request, refreshSession };
}