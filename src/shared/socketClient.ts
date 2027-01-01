import type { PortalClient } from './syncContract';

export interface SocketLike {
  auth?: Record<string, unknown>;
  connected: boolean;
  connect(): void;
  disconnect(): void;
  emit(event: string, payload?: unknown): void;
  on(event: string, listener: (...args: any[]) => void): void;
}

export function bindPortalRooms(
  socket: SocketLike,
  opts: {
    portal: PortalClient;
    sub: string;
    driverId?: string;
    onHydrate: () => Promise<void> | void;
    onAuthRevoked: () => void;
  }
) {
  socket.on('connect', async () => {
    socket.emit('portal:join', {
      portal: opts.portal,
      sub: opts.sub,
      driverId: opts.driverId,
    });
    await opts.onHydrate();
  });

  socket.on('auth:revoked', () => {
    opts.onAuthRevoked();
    socket.disconnect();
  });
}