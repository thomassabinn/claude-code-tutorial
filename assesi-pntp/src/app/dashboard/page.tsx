import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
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

  // Get analysis count & recent analyses with municipality names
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

  // Map municipality IDs to names for analyses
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

  // Criteria fix cards stats (for Kanban overview)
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
    <div>
      {/* Welcome */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold mb-1">
            Bem-vindo, {profile?.full_name?.split(' ')[0] || 'Usuário'} 👋
          </h2>
          <p className="text-muted-foreground">
            {isAdmin
              ? 'Visão geral da transparência de todos os municípios.'
              : 'Acompanhe a transparência do seu portal.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/municipalities/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-assesi-blue hover:bg-assesi-blue/90 text-white text-sm font-semibold rounded-xl transition-all duration-200 hover:shadow-lg hover:shadow-assesi-blue/25"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Novo Município
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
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
      />

      {/* Empty state */}
      {(municipalityCount || 0) === 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-12 text-center mt-8">
          <div className="w-20 h-20 rounded-2xl bg-assesi-blue/10 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-assesi-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold mb-2">Nenhum município cadastrado</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Comece cadastrando um município para iniciar a auditoria automática
            de transparência contra os critérios PNTP 2025.
          </p>
          <Link
            href="/dashboard/municipalities/new"
            className="inline-flex items-center gap-2 px-6 py-3 bg-assesi-blue hover:bg-assesi-blue/90 text-white font-semibold rounded-xl transition-all duration-200 hover:shadow-lg hover:shadow-assesi-blue/25"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Cadastrar Município
          </Link>
        </div>
      )}
    </div>
  )
}
