import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DashboardClient } from './dashboard-client'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'super_admin' || profile?.role === 'analyst'

  // Get municipality count
  const { count: municipalityCount } = await supabase
    .from('municipalities')
    .select('*', { count: 'exact', head: true })

  // Get all municipalities with scores
  const { data: municipalities } = await supabase
    .from('municipalities')
    .select('id, name, current_score, current_seal, entity_type, state_code')
    .order('name')

  // Get analysis count & recent analyses
  const { count: analysisCount } = await supabase
    .from('analyses')
    .select('*', { count: 'exact', head: true })

  const { data: recentAnalyses } = await supabase
    .from('analyses')
    .select('id, status, final_score, seal_earned, created_at, municipality_id')
    .order('created_at', { ascending: false })
    .limit(8)

  // Get criteria stats
  const { count: criteriaCount } = await supabase
    .from('pntp_criteria')
    .select('*', { count: 'exact', head: true })

  // Get URL mapping totals
  const { count: totalUrlMappings } = await supabase
    .from('url_dictionaries')
    .select('*', { count: 'exact', head: true })

  // Compute stats
  const municipalitiesWithScore = (municipalities || []).filter(m => m.current_score != null)
  const avgScore = municipalitiesWithScore.length > 0
    ? municipalitiesWithScore.reduce((sum, m) => sum + (m.current_score || 0), 0) / municipalitiesWithScore.length
    : null

  // Seal distribution
  const sealCounts: Record<string, number> = { diamante: 0, ouro: 0, prata: 0, bronze: 0, nenhum: 0 }
  for (const m of municipalities || []) {
    if (m.current_seal && sealCounts[m.current_seal] !== undefined) {
      sealCounts[m.current_seal]++
    } else {
      sealCounts.nenhum++
    }
  }
  const sealData = Object.entries(sealCounts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))

  // Map municipality IDs to names
  const muniMap: Record<string, string> = {}
  for (const m of municipalities || []) {
    muniMap[m.id] = m.name
  }

  const analysesForChart = (recentAnalyses || []).map(a => ({
    id: a.id,
    municipality: muniMap[a.municipality_id] || 'Desconhecido',
    score: a.final_score,
    seal: a.seal_earned,
    date: new Date(a.created_at).toLocaleDateString('pt-BR'),
    status: a.status,
  }))

  // Top municipalities by score (for ranking widget)
  const { data: topMunicipalities } = await supabase
    .from('municipalities')
    .select('id, name, current_score, current_seal, state_code, entity_type')
    .not('current_score', 'is', null)
    .order('current_score', { ascending: false })
    .limit(8)

  // Score history for progress chart
  const { data: scoreHistory } = await supabase
    .from('analyses')
    .select('id, municipality_id, final_score, seal_earned, completed_at, created_at')
    .eq('status', 'completed')
    .not('final_score', 'is', null)
    .order('completed_at', { ascending: true })
    .limit(30)

  // Map top municipalities
  const topMunis = (topMunicipalities || []).map(m => ({
    id: m.id,
    name: m.name,
    score: m.current_score as number,
    seal: m.current_seal,
    state: m.state_code,
    entityType: m.entity_type,
  }))

  // Map score history for progress chart
  const progressData = (scoreHistory || []).map(a => ({
    municipality: muniMap[a.municipality_id] || 'Desconhecido',
    municipalityId: a.municipality_id,
    score: a.final_score as number,
    date: new Date(a.completed_at || a.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
  }))

  // Criteria fix cards stats
  const { data: fixCards } = await supabase
    .from('criteria_fix_cards')
    .select('status')

  const cardCounts = { pending: 0, in_progress: 0, fixed: 0, verified: 0 }
  for (const card of fixCards || []) {
    if (card.status in cardCounts) {
      cardCounts[card.status as keyof typeof cardCounts]++
    }
  }

  return (
    <DashboardClient
      municipalityCount={municipalityCount || 0}
      analysisCount={analysisCount || 0}
      avgScore={avgScore}
      criteriaCount={criteriaCount || 103}
      totalUrlMappings={totalUrlMappings || 0}
      sealData={sealData}
      analyses={analysesForChart}
      cardCounts={cardCounts}
      isAdmin={isAdmin}
      topMunicipalities={topMunis}
      scoreHistory={progressData}
    />
  )
}
