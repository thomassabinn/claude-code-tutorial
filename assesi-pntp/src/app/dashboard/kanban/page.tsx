import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { KanbanGlobalClient } from './kanban-global-client'

export default async function KanbanPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Get user profile + role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'super_admin' || profile?.role === 'analyst'

  // For municipal managers: get their municipalities via membership
  let userMunicipalityIds: string[] = []
  if (!isAdmin) {
    const { data: memberships } = await supabase
      .from('municipality_members')
      .select('municipality_id')
      .eq('user_id', user.id)

    userMunicipalityIds = (memberships || []).map(m => m.municipality_id)
  }

  // Load municipalities (all for admin, only member's for manager)
  let municipalitiesQuery = supabase
    .from('municipalities')
    .select('id, name, state_code, entity_type, current_score, current_seal')
    .order('name')

  if (!isAdmin && userMunicipalityIds.length > 0) {
    municipalitiesQuery = municipalitiesQuery.in('id', userMunicipalityIds)
  }

  const { data: municipalities } = await municipalitiesQuery

  // If manager has no municipalities at all, show empty state
  if (!isAdmin && userMunicipalityIds.length === 0) {
    return (
      <KanbanGlobalClient
        isAdmin={false}
        municipalities={[]}
        cardCountsByMunicipality={{}}
        userName={profile?.full_name || 'Usuario'}
      />
    )
  }

  // Load criteria_fix_cards counts per municipality + status
  const muniIds = (municipalities || []).map(m => m.id)

  // Batch query cards — get municipality_id and status for counting
  let allCards: { municipality_id: string; status: string; classification: string }[] = []
  if (muniIds.length > 0) {
    // Query in batches of 200 IDs
    for (let i = 0; i < muniIds.length; i += 200) {
      const batch = muniIds.slice(i, i + 200)
      const { data: cards } = await supabase
        .from('criteria_fix_cards')
        .select('municipality_id, status')
        .in('municipality_id', batch)

      // Get classification from criteria
      if (cards && cards.length > 0) {
        allCards = allCards.concat(cards.map(c => ({
          municipality_id: c.municipality_id,
          status: c.status,
          classification: '', // We'll enrich below if needed
        })))
      }
    }
  }

  // Build counts per municipality
  const cardCountsByMunicipality: Record<string, {
    pending: number
    in_progress: number
    fixed: number
    verified: number
    total: number
  }> = {}

  for (const card of allCards) {
    if (!cardCountsByMunicipality[card.municipality_id]) {
      cardCountsByMunicipality[card.municipality_id] = { pending: 0, in_progress: 0, fixed: 0, verified: 0, total: 0 }
    }
    const counts = cardCountsByMunicipality[card.municipality_id]
    counts.total++
    if (card.status === 'pending') counts.pending++
    else if (card.status === 'in_progress') counts.in_progress++
    else if (card.status === 'fixed') counts.fixed++
    else if (card.status === 'verified') counts.verified++
  }

  // Format municipalities
  const formattedMunicipalities = (municipalities || []).map(m => ({
    id: m.id,
    name: m.name,
    stateCode: m.state_code,
    entityType: m.entity_type as 'executive' | 'legislative',
    currentScore: m.current_score,
    currentSeal: m.current_seal,
  }))

  return (
    <KanbanGlobalClient
      isAdmin={isAdmin}
      municipalities={formattedMunicipalities}
      cardCountsByMunicipality={cardCountsByMunicipality}
      userName={profile?.full_name || 'Usuario'}
    />
  )
}
