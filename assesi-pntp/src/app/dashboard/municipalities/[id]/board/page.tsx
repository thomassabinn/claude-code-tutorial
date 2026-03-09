import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { KanbanBoardClient } from './kanban-board-client'

export default async function KanbanBoardPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const { data: municipality, error } = await supabase
    .from('municipalities')
    .select('*')
    .eq('id', id)
    .single()

  if (!municipality || error) notFound()

  // Get all fix cards for this municipality with criteria info
  const { data: cards } = await supabase
    .from('criteria_fix_cards')
    .select(`
      id, status, notes, assigned_to, fixed_at, verified_at, created_at, updated_at,
      criteria_id,
      analysis_id
    `)
    .eq('municipality_id', id)
    .order('created_at')

  // Get criteria details for each card
  const criteriaIds = (cards || []).map(c => c.criteria_id).filter(Boolean)
  const { data: criteria } = criteriaIds.length > 0
    ? await supabase
        .from('pntp_criteria')
        .select('id, code, description, classification, dimension, video_tutorial_url')
        .in('id', criteriaIds)
    : { data: [] }

  // Get screenshots for this municipality
  const analysisIds = [...new Set((cards || []).map(c => c.analysis_id).filter(Boolean))]
  const { data: screenshots } = analysisIds.length > 0
    ? await supabase
        .from('analysis_screenshots')
        .select('id, criteria_id, screenshot_url, page_url')
        .in('analysis_id', analysisIds)
    : { data: [] }

  // Get comment counts per card
  const cardIds = (cards || []).map(c => c.id)
  const { data: commentCounts } = cardIds.length > 0
    ? await supabase
        .from('card_comments')
        .select('card_id')
        .in('card_id', cardIds)
    : { data: [] }

  // Format data for client
  const criteriaMap: Record<string, { code: string; description: string; classification: string; dimension: string; video_tutorial_url: string | null }> = {}
  for (const c of criteria || []) {
    criteriaMap[c.id] = c
  }

  const screenshotMap: Record<string, string> = {}
  for (const s of screenshots || []) {
    screenshotMap[s.criteria_id] = s.screenshot_url || s.page_url
  }

  const commentCountMap: Record<string, number> = {}
  for (const c of commentCounts || []) {
    commentCountMap[c.card_id] = (commentCountMap[c.card_id] || 0) + 1
  }

  const formattedCards = (cards || []).map(card => ({
    id: card.id,
    status: card.status as 'pending' | 'in_progress' | 'fixed' | 'verified',
    notes: card.notes,
    criteriaCode: criteriaMap[card.criteria_id]?.code || '?',
    criteriaDescription: criteriaMap[card.criteria_id]?.description || '',
    classification: criteriaMap[card.criteria_id]?.classification || 'recommended',
    dimension: criteriaMap[card.criteria_id]?.dimension || '',
    videoUrl: criteriaMap[card.criteria_id]?.video_tutorial_url || null,
    screenshotUrl: screenshotMap[card.criteria_id] || null,
    commentCount: commentCountMap[card.id] || 0,
    criteriaId: card.criteria_id,
  }))

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <Link href={`/dashboard/municipalities/${id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span>/</span>
        <span className="text-foreground">Quadro de Correções</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">📋 Quadro de Correções</h2>
          <p className="text-muted-foreground">
            Acompanhe a correção de cada critério reprovado. Arraste os cards entre colunas.
          </p>
        </div>
        <Link
          href={`/dashboard/municipalities/${id}`}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors"
        >
          ← Voltar
        </Link>
      </div>

      {formattedCards.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border/50 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-assesi-yellow/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📋</span>
          </div>
          <h3 className="text-lg font-semibold mb-2">Nenhuma correção pendente</h3>
          <p className="text-muted-foreground max-w-md mx-auto">
            Execute uma análise primeiro. Os critérios reprovados aparecerão aqui automaticamente como cards para correção.
          </p>
        </div>
      ) : (
        <KanbanBoardClient
          cards={formattedCards}
          municipalityId={id}
          userId={user.id}
          userRole={profile?.role || 'municipal_manager'}
        />
      )}
    </div>
  )
}
