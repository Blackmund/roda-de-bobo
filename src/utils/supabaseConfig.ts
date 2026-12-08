/**
 * Configuracao do Supabase sem a biblioteca: o cliente (supabaseClient.ts, ~230 KB) so e baixado
 * quando as variaveis VITE_SUPABASE_* estao configuradas.
 */
const env = (import.meta as unknown as { env?: Record<string, string> }).env;
export const supabaseUrl = env?.VITE_SUPABASE_URL || '';
export const supabaseAnonKey = env?.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'MY_SUPABASE_URL' &&
  supabaseAnonKey !== 'MY_SUPABASE_ANON_KEY' &&
  supabaseUrl.startsWith('http')
);

export type RoomConnectionStatus = 'Connected' | 'Reconnecting' | 'Offline';

export interface PresencePeer {
  userId: string;
  isHost: boolean;
  onlineAt: string;
}

