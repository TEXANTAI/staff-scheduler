import 'server-only'  // build-time error if imported in a client component
import { createClient } from '@supabase/supabase-js'

// Server-only. Never import this in client components.
// Lazy singleton — avoids crashing at build time if the env var is not yet set.
let _admin: ReturnType<typeof createClient> | null = null

export function getAdminClient() {
  if (!_admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set in .env.local')
    _admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  }
  return _admin
}

// Convenience alias
export const supabaseAdmin = { get auth() { return getAdminClient().auth } }
