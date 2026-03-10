import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AnalysesClient } from './analyses-client'

export default async function AnalysesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Get all analyses with municipality info
  const { data: analyses } = await supabase
    .from('analyses')
    .select('id, status, overall_score, seal, progress, duration_seconds, error_message, created_at, started_at, completed_at, municipality_id, triggered_by, criteria_analyzed, essential_met, essential_total, mandatory_met, recommended_met')
    .order('created_at', { ascending: false })

  // Get municipalities for the "new analysis" selector
  const { data: municipalities } = await supabase
    .from('municipalities')
    .select('id, name, state_code, entity_type, current_score, current_seal')
    .order('name')

  // Build municipality name map
  const muniMap: Record<string, { name: string; state_code: string; entity_type: string }> = {}
  for (const m of municipalities || []) {
    muniMap[m.id] = { name: m.name, state_code: m.state_code, entity_type: m.entity_type }
  }

  // Enrich analyses with municipality names
  const enrichedAnalyses = (analyses || []).map(a => ({
    ...a,
    municipality_name: muniMap[a.municipality_id]?.name || 'Desconhecido',
    municipality_state: muniMap[a.municipality_id]?.state_code || '',
    municipality_entity: muniMap[a.municipality_id]?.entity_type || '',
  }))

  return (
    <div>
      <AnalysesClient
        analyses={enrichedAnalyses}
        municipalities={(municipalities || []).map(m => ({
          id: m.id,
          name: m.name,
          state_code: m.state_code,
          entity_type: m.entity_type,
          current_score: m.current_score,
          current_seal: m.current_seal,
        }))}
      />
    </div>
  )
}
