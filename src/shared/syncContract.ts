export type PortalClient = 'rider_app' | 'driver_app' | 'admin_web';
export type UserRole = 'rider' | 'driver' | 'admin';
export type AdminSubRole = 'super_admin' | 'dispatch' | 'finance' | 'compliance' | 'audit';

export type TripStatus =
  | 'searching'
  | 'driver_assigned'
  | 'en_route_pickup'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface AuthSession {
  accessToken: string;
  refreshToken?: string; // Mobile clients: store in Keychain/Keystore; web: avoid plain localStorage if possible
  role: UserRole;
  adminSubRole?: AdminSubRole;
  sub: string;
  driverId?: string;
  tv?: number;
  sid?: string;
  mfa?: boolean;
  expiresAt?: number; // epoch ms
}

export const SOCKET_EVENTS = {
  TRIP_CREATED: 'trip:created',
  TRIP_ASSIGNED: 'trip:assigned',
  TRIP_STATUS: 'trip:status',
  TRIP_LOCATION: 'trip:location',
  DRIVER_AVAILABILITY: 'driver:availability',
  AUTH_REVOKED: 'auth:revoked',
} as const;