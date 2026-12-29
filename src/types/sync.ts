import { CustomPin } from './map';

export interface ItemStamp<T> {
  v: T;
  t: number;
}

export interface SyncProfileData {
  id: string;
  name: string;
  updatedAt: number;
  collected: Record<string, ItemStamp<boolean>>;
  customPins: Record<string, ItemStamp<CustomPin | null>>; // null = deletion tombstone
  notes: Record<string, ItemStamp<string>>; // "" = deletion tombstone
  hidden?: Record<string, ItemStamp<boolean>>; // true = user-deleted/hidden marker
}

export interface ProfileSummary {
  id: string;
  name: string;
  collectedCount: number;
  customPinsCount: number;
  hiddenCount?: number;
  updatedAt: number;
}

export interface ConnectedDevice {
  id: string;
  device: 'pc' | 'mobile';
}

export interface SyncServerInfo {
  serverNow: number;
  lanUrls: string[];
  primaryUrl: string;
  qrSvg: string;
  connectedClients: number;
  devices: ConnectedDevice[];
  profiles: ProfileSummary[];
}

export interface BeaconPayload {
  id: string;
  senderId: string;
  senderDevice: 'pc' | 'mobile';
  pointUid: string;
  title: string;
  lat: number;
  lng: number;
  sentAt: number;
}

export interface GistPresenceEntry {
  id: string;
  device: 'pc' | 'mobile';
  lastSeen: number;
}

export interface GistLiveState {
  presence: Record<string, GistPresenceEntry>;
  beacon?: BeaconPayload | null;
}

export interface GistSyncConfig {
  enabled: boolean;
  autoSync?: boolean;
  token: string;
  gistId: string;
  lastSyncAt?: number;
}
