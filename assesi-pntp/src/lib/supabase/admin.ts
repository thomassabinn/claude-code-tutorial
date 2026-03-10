// ============================================
// Supabase Admin Client — for background tasks
// ============================================
// This client is used by the analysis engine which runs
// outside the normal request/response cookie context.
// It either uses the service role key (preferred) or
// falls back to an access token from the user's session.

import { createClient } from '@supabase/supabase-js'

export function createAnalysisClient(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  // Prefer service role key (bypasses RLS completely)
  if (serviceRoleKey && serviceRoleKey.length > 20) {
    return createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }

  // Fallback: use anon key with user's access token (respects RLS)
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  if (accessToken) {
    return createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }

  throw new Error(
    'Analysis engine requires either SUPABASE_SERVICE_ROLE_KEY or a valid access token.'
  )
}
