import { createClient } from '@supabase/supabase-js';

let authClientInstance = null;
let adminClientInstance = null;

const BASE_CLIENT_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

function getPublicConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  return { url, anonKey };
}

export function isSupabaseConfigured() {
  const { url, anonKey } = getPublicConfig();
  return Boolean(url && anonKey);
}

/**
 * Lightweight public/anon client used only for JWT verification (auth.getUser)
 * and unauthenticated health checks. Never uses service-role credentials.
 */
export function getSupabaseAuthClient() {
  const { url, anonKey } = getPublicConfig();
  if (!url || !anonKey) {
    throw new Error('Supabase public configuration (SUPABASE_URL, SUPABASE_ANON_KEY) is missing.');
  }

  if (!authClientInstance) {
    authClientInstance = createClient(url, anonKey, BASE_CLIENT_OPTIONS);
  }
  return authClientInstance;
}

/**
 * Creates a request-scoped Supabase client authenticated as the calling user.
 * All queries executed through this client enforce PostgreSQL RLS policies
 * and column-level write guards with auth.uid() set to the verified user.
 */
export function createUserClient(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') {
    throw new Error('A valid user access token is required to create a user-scoped Supabase client.');
  }

  const { url, anonKey } = getPublicConfig();
  if (!url || !anonKey) {
    throw new Error('Supabase public configuration (SUPABASE_URL, SUPABASE_ANON_KEY) is missing.');
  }

  return createClient(url, anonKey, {
    ...BASE_CLIENT_OPTIONS,
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Isolated, lazy-initialized server-only service-role client.
 * STRICT RULE: Never import into frontend code and never use for ordinary CRUD.
 * Reserved solely for privileged backend operations intentionally blocked by RLS
 * (e.g., workspace invite email lookup and server-generated notification inserts).
 */
export function getSupabaseAdminClient() {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Supabase server-only admin configuration (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) is missing.'
    );
  }

  if (!adminClientInstance) {
    adminClientInstance = createClient(url, serviceRoleKey, BASE_CLIENT_OPTIONS);
  }
  return adminClientInstance;
}

/**
 * Non-destructive connectivity check using the public Supabase Auth health endpoint.
 * Never prints or returns credentials, keys, or user records.
 */
export async function checkSupabaseHealth() {
  const { url, anonKey } = getPublicConfig();
  if (!url || !anonKey) {
    return 'not_configured';
  }

  try {
    const endpoint = `${url.replace(/\/+$/, '')}/auth/v1/health`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(5000),
    });
    return response.ok ? 'connected' : 'disconnected';
  } catch {
    return 'disconnected';
  }
}
