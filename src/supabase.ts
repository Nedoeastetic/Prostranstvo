import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const endpoint = URL.canParse(url ?? '') ? new URL(url!) : null;

export const supabase = endpoint && key?.startsWith('sb_publishable_') &&
  (endpoint.protocol === 'https:' || (import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(endpoint.hostname)))
  ? createClient(endpoint.href, key, { auth: { flowType: 'pkce', detectSessionInUrl: false } })
  : null;

export const workspaceNamespace = (userId: string) => `prostranstvo:${endpoint?.origin}:${userId}`;
