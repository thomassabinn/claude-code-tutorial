// ============================================
// API Route: POST /api/analysis/run/[id]
// ============================================
// Long-running endpoint that executes the analysis engine.
// Client fires this without awaiting (fire-and-forget).
// Progress is polled via /api/analysis/status/[id].

import { NextRequest, NextResponse } from 'next/server'
import { runAnalysis } from '@/lib/analysis/engine'
import { createAnalysisClient } from '@/lib/supabase/admin'
import type { AnalysisConfig } from '@/lib/analysis/types'

export const maxDuration = 300 // 5 min max

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: analysisId } = await params

  try {
    const body = await req.json()
    const { accessToken, config } = body as {
      accessToken: string
      config: AnalysisConfig
    }

    if (!accessToken || !config) {
      return NextResponse.json({ error: 'Missing accessToken or config' }, { status: 400 })
    }

    // Use admin client (service role) to bypass RLS for engine writes
    const supabase = createAnalysisClient(accessToken)

    // Verify analysis exists and is running
    const { data: analysis } = await supabase
      .from('analyses')
      .select('id, status')
      .eq('id', analysisId)
      .single()

    if (!analysis) {
      return NextResponse.json({ error: 'Analise nao encontrada' }, { status: 404 })
    }

    if (analysis.status !== 'running') {
      return NextResponse.json({ error: 'Analise nao esta em execucao' }, { status: 400 })
    }

    console.log(`[Engine API] Starting analysis ${analysisId}`)

    // Run the engine synchronously — this will take minutes
    await runAnalysis(supabase, analysisId, config)

    console.log(`[Engine API] Analysis ${analysisId} completed`)

    return NextResponse.json({ status: 'completed' })

  } catch (err) {
    console.error(`[Engine API] Analysis ${analysisId} failed:`, err)
    return NextResponse.json({ error: 'Engine error' }, { status: 500 })
  }
}
