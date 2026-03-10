// ============================================
// API Route: POST /api/analysis/start
// ============================================
// Step 1: Creates analysis record and returns ID immediately.
// Step 2: Client then calls /api/analysis/run/[id] to execute.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ENGINE_VERSION } from '@/lib/analysis/engine'
import { z } from 'zod'

const StartAnalysisSchema = z.object({
  municipalityId: z.string().uuid('municipalityId deve ser um UUID valido'),
  includeAiAnalysis: z.boolean().default(false),
  criteriaScope: z.enum(['all', 'essential', 'essential_mandatory']).default('all'),
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
    }

    const body = await req.json()
    const parsed = StartAnalysisSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json({
        error: 'Dados invalidos',
        details: parsed.error.issues.map(i => i.message),
      }, { status: 400 })
    }

    const { municipalityId, includeAiAnalysis, criteriaScope } = parsed.data

    // Verify municipality exists
    const { data: municipality } = await supabase
      .from('municipalities')
      .select('id, name')
      .eq('id', municipalityId)
      .single()

    if (!municipality) {
      return NextResponse.json({ error: 'Municipio nao encontrado' }, { status: 404 })
    }

    // Auto-delete failed analyses (cleanup)
    const { data: failedAnalyses } = await supabase
      .from('analyses')
      .select('id')
      .eq('municipality_id', municipalityId)
      .eq('status', 'failed')

    if (failedAnalyses && failedAnalyses.length > 0) {
      const failedIds = failedAnalyses.map(a => a.id)

      const { data: relatedResults } = await supabase
        .from('analysis_criteria_results')
        .select('id')
        .in('analysis_id', failedIds)

      if (relatedResults && relatedResults.length > 0) {
        await supabase.from('analysis_verification_scores')
          .delete()
          .in('criteria_result_id', relatedResults.map(r => r.id))
      }

      await supabase.from('analysis_criteria_results').delete().in('analysis_id', failedIds)
      await supabase.from('criteria_fix_cards').delete().in('analysis_id', failedIds)
      await supabase.from('analyses').delete().in('id', failedIds)

      console.log(`[API] Auto-deleted ${failedIds.length} failed analyses for municipality ${municipalityId}`)
    }

    // Check for existing running analysis
    const { data: runningAnalysis } = await supabase
      .from('analyses')
      .select('id, started_at')
      .eq('municipality_id', municipalityId)
      .eq('status', 'running')
      .limit(1)
      .single()

    if (runningAnalysis) {
      // Auto-expire analyses stuck for more than 6 minutes (Vercel max is 5min + buffer)
      const startedAt = new Date(runningAnalysis.started_at).getTime()
      const staleThreshold = 6 * 60 * 1000
      if (Date.now() - startedAt > staleThreshold) {
        // Clean up partial child rows before marking failed
        const { data: staleResults } = await supabase
          .from('analysis_criteria_results')
          .select('id')
          .eq('analysis_id', runningAnalysis.id)
        if (staleResults && staleResults.length > 0) {
          await supabase.from('analysis_verification_scores')
            .delete()
            .in('criteria_result_id', staleResults.map(r => r.id))
          await supabase.from('analysis_criteria_results')
            .delete()
            .eq('analysis_id', runningAnalysis.id)
        }
        await supabase.from('criteria_fix_cards')
          .delete()
          .eq('analysis_id', runningAnalysis.id)
        await supabase
          .from('analyses')
          .update({
            status: 'failed',
            error_message: 'Analise expirou (tempo limite excedido)',
            completed_at: new Date().toISOString(),
          })
          .eq('id', runningAnalysis.id)
        console.log(`[API] Expired stale analysis ${runningAnalysis.id} and cleaned child rows`)
      } else {
        return NextResponse.json({
          error: 'Ja existe uma analise em andamento',
          analysisId: runningAnalysis.id,
        }, { status: 409 })
      }
    }

    // Create analysis record — use optimistic insert to prevent race conditions.
    // If two requests reach this point simultaneously, both will insert,
    // but the second check-and-fail ensures only one runs.
    const { data: analysis, error: insertError } = await supabase
      .from('analyses')
      .insert({
        municipality_id: municipalityId,
        status: 'running',
        triggered_by: user.id,
        engine_version: ENGINE_VERSION,
        started_at: new Date().toISOString(),
        progress: { pct: 0, step: 'Iniciando...', total: 0, completed: 0, errors: 0 },
      })
      .select('id')
      .single()

    if (insertError || !analysis) {
      console.error('[API] Failed to create analysis:', insertError)
      return NextResponse.json({ error: 'Erro ao criar analise' }, { status: 500 })
    }

    // Double-check: verify no other running analysis was created in the meantime
    const { data: runningNow } = await supabase
      .from('analyses')
      .select('id')
      .eq('municipality_id', municipalityId)
      .eq('status', 'running')
      .order('started_at', { ascending: true })

    if (runningNow && runningNow.length > 1 && runningNow[0].id !== analysis.id) {
      // We lost the race — clean up our duplicate
      await supabase.from('analyses').delete().eq('id', analysis.id)
      return NextResponse.json({
        error: 'Ja existe uma analise em andamento',
        analysisId: runningNow[0].id,
      }, { status: 409 })
    }

    // Get session token for the run endpoint
    const { data: { session } } = await supabase.auth.getSession()

    return NextResponse.json({
      analysisId: analysis.id,
      accessToken: session?.access_token,
      config: { municipalityId, includeAiAnalysis, criteriaScope },
    })

  } catch (err) {
    console.error('[API] Unexpected error:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
