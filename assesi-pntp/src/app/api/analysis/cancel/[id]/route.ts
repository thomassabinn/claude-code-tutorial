// ============================================
// API Route: POST /api/analysis/cancel/[id]
// ============================================
// Cancels a stuck/running analysis by marking it as failed.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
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

    const { data: analysis } = await supabase
      .from('analyses')
      .select('id, status')
      .eq('id', id)
      .single()

    if (!analysis) {
      return NextResponse.json({ error: 'Analise nao encontrada' }, { status: 404 })
    }

    if (analysis.status !== 'running') {
      return NextResponse.json({ error: 'Analise nao esta em andamento' }, { status: 400 })
    }

    const { error } = await supabase
      .from('analyses')
      .update({
        status: 'failed',
        error_message: 'Analise cancelada pelo usuario',
        completed_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: 'Erro ao cancelar analise' }, { status: 500 })
    }

    return NextResponse.json({ status: 'cancelled' })

  } catch (err) {
    console.error('[API] Cancel error:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
