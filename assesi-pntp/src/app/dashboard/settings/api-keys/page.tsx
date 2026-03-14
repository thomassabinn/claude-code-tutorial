import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ApiKeysClient } from './api-keys-client'

export default async function ApiKeysPage() {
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

  // Fetch existing API keys
  const { data: apiKeys } = await supabase
    .from('api_keys')
    .select('id, key_name, key_hint, is_active, created_at, updated_at')
    .eq('user_id', user.id)
    .order('key_name')

  return <ApiKeysClient apiKeys={apiKeys || []} />
}
