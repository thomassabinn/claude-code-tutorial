import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SystemClient } from './system-client'

export default async function SystemPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Super admin guard
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'super_admin') {
    redirect('/dashboard/settings/profile')
  }

  // Fetch stats
  const [
    { count: municipalityCount },
    { count: analysisCount },
    { count: userCount },
    { count: criteriaCount },
  ] = await Promise.all([
    supabase.from('municipalities').select('*', { count: 'exact', head: true }),
    supabase.from('analyses').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('pntp_criteria').select('*', { count: 'exact', head: true }),
  ])

  // Check API key status
  const { data: apiKeys } = await supabase
    .from('api_keys')
    .select('key_name, is_active')
    .eq('user_id', user.id)

  const firecrawlConfigured = apiKeys?.some(k => k.key_name === 'firecrawl_api_key' && k.is_active) || !!process.env.FIRECRAWL_API_KEY
  const anthropicConfigured = apiKeys?.some(k => k.key_name === 'anthropic_api_key' && k.is_active) || !!process.env.ANTHROPIC_API_KEY

  return (
    <SystemClient
      stats={{
        municipalities: municipalityCount || 0,
        analyses: analysisCount || 0,
        users: userCount || 0,
        criteria: criteriaCount || 0,
      }}
      apiStatus={{
        firecrawl: firecrawlConfigured,
        anthropic: anthropicConfigured,
      }}
    />
  )
}
