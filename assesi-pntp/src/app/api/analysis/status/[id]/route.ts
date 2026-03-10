// ============================================
// API Route: GET /api/analysis/status/[id]
// ============================================
// Polls analysis progress and returns current state.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
    }

    const { data: analysis, error } = await supabase
      .from('analyses')
      .select('id, status, progress, overall_score, seal, essential_met, essential_total, mandatory_met, recommended_met, criteria_analyzed, criteria_applicable, dimension_scores, duration_seconds, error_message, started_at, completed_at')
      .eq('id', id)
      .single()

    if (error || !analysis) {
      return NextResponse.json({ error: 'Analise nao encontrada' }, { status: 404 })
    }

    return NextResponse.json(analysis)

  } catch (err) {
    console.error('[API] Status error:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
