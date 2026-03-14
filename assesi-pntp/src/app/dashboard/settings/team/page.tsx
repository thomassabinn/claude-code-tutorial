import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TeamClient } from './team-client'

export default async function TeamPage() {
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

  // Fetch all users with their municipality memberships
  const { data: users } = await supabase
    .from('profiles')
    .select('id, full_name, role, avatar_url')
    .order('full_name')

  // Fetch municipality memberships for all users
  const { data: memberships } = await supabase
    .from('municipality_members')
    .select('user_id, municipality_id, role, municipalities(name)')

  // Merge memberships into users
  const usersWithMemberships = (users || []).map((u) => ({
    ...u,
    municipalities: (memberships || [])
      .filter((m) => m.user_id === u.id)
      .map((m) => ({
        id: m.municipality_id,
        name: (m.municipalities as unknown as { name: string } | null)?.name || 'Desconhecido',
        role: m.role,
      })),
  }))

  return <TeamClient users={usersWithMemberships} currentUserId={user.id} />
}
