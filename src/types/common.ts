import { z } from 'zod';

export const UuidSchema = z.string().uuid();
export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
export const TimeStringSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');

export interface SyncableEntity {
  id: string;
  user_id: string;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ConnectivityState =
  | 'ONLINE'
  | 'OFFLINE'
  | 'RECONNECTING'
  | 'SYNCING'
  | 'SYNC_ERROR';
