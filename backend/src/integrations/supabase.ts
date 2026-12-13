import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../config/env.ts';

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

export function getSupabasePublic(): SupabaseClient | null {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  if (!publicClient) {
    publicClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publicClient;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export async function checkSupabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { configured: false, connected: false, error: 'Supabase environment variables not configured' };
  }
  try {
    new URL(env.supabaseUrl);
  } catch {
    return {
      configured: true,
      connected: false,
      error: 'SUPABASE_URL is not a valid https:// project URL.',
    };
  }
  try {
    const admin = getSupabaseAdmin();
    if (!admin) return { configured: false, connected: false };
    const { error } = await admin.from('profiles').select('id').limit(1);
    if (error) {
      return {
        configured: true,
        connected: false,
        error:
          error.message ||
          error.details ||
          error.hint ||
          error.code ||
          'Database query failed (check SQL migrations and keys).',
      };
    }
    return { configured: true, connected: true };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}
