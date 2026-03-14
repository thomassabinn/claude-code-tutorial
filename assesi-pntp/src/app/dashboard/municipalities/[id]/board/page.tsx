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

  // Auto-dedup: if there are duplicate fix cards (same criteria_id), keep only the most progressed one.
  // This handles legacy data from before the dedup engine logic was added.
  const { data: allCardsForDedup } = await supabase
    .from('criteria_fix_cards')
    .select('id, criteria_id, status')
    .eq('municipality_id', id)

  if (allCardsForDedup && allCardsForDedup.length > 0) {
    const STATUS_RANK: Record<string, number> = { verified: 4, fixed: 3, in_progress: 2, pending: 1 }
    const groups = new Map<string, typeof allCardsForDedup>()
    for (const card of allCardsForDedup) {
      const g = groups.get(card.criteria_id) || []
      g.push(card)
      groups.set(card.criteria_id, g)
    }
    const idsToDelete: string[] = []
    for (const [, cards] of groups) {
      if (cards.length <= 1) continue
      cards.sort((a, b) => (STATUS_RANK[b.status] || 0) - (STATUS_RANK[a.status] || 0))
      for (let i = 1; i < cards.length; i++) idsToDelete.push(cards[i].id)
    }
    if (idsToDelete.length > 0) {
      for (let i = 0; i < idsToDelete.length; i += 200) {
        await supabase.from('criteria_fix_cards').delete().in('id', idsToDelete.slice(i, i + 200))
      }
    }
  }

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

  // Fetch assignee profiles
  const assigneeIds = [...new Set((cards || []).map(c => c.assigned_to).filter(Boolean))]
  const { data: assigneeProfiles } = assigneeIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', assigneeIds)
    : { data: [] }

  // Fetch municipality members for the assign dropdown
  const { data: memberRows } = await supabase
    .from('municipality_members')
    .select('user_id')
    .eq('municipality_id', id)

  const memberIds = (memberRows || []).map(m => m.user_id)
  const { data: memberProfiles } = memberIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, role')
        .in('id', memberIds)
    : { data: [] }

  // Format data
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

  const assigneeMap: Record<string, { name: string; avatar: string | null }> = {}
  for (const p of assigneeProfiles || []) {
    assigneeMap[p.id] = { name: p.full_name || 'Usuário', avatar: p.avatar_url }
  }

  const members = (memberProfiles || []).map(p => ({
    id: p.id,
    name: p.full_name || 'Usuário',
    avatar: p.avatar_url,
    role: p.role || 'municipal_manager',
  }))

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
    assignedTo: card.assigned_to || null,
    assigneeName: card.assigned_to ? assigneeMap[card.assigned_to]?.name || null : null,
    assigneeAvatar: card.assigned_to ? assigneeMap[card.assigned_to]?.avatar || null : null,
    createdAt: card.created_at,
    fixedAt: card.fixed_at,
    verifiedAt: card.verified_at,
  }))

  // Stats for the header
  const totalCards = formattedCards.length
  const fixedCount = formattedCards.filter(c => c.status === 'fixed' || c.status === 'verified').length
  const progressPercent = totalCards > 0 ? Math.round((fixedCount / totalCards) * 100) : 0

  // Per-status counts for header stats
  const pendingCount = formattedCards.filter(c => c.status === 'pending').length
  const inProgressCount = formattedCards.filter(c => c.status === 'in_progress').length
  const verifiedCount = formattedCards.filter(c => c.status === 'verified').length

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] overflow-hidden">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground/60 mb-3 shrink-0">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municipios</Link>
        <span className="text-muted-foreground/30">/</span>
        <Link href={`/dashboard/municipalities/${id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span className="text-muted-foreground/30">/</span>
        <span className="text-foreground/80">Quadro de Correcoes</span>
      </div>

      {/* Header — compact */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold">Quadro de Correcoes</h2>
          {totalCards > 0 && (
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground/50">
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-red-500" />
                {pendingCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-yellow-500" />
                {inProgressCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-green-500" />
                {fixedCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-blue-500" />
                {verifiedCount}
              </span>
              <span className="text-muted-foreground/30">|</span>
              <span className="text-foreground/50 tabular-nums">{progressPercent}%</span>
            </div>
          )}
        </div>
        <Link
          href={`/dashboard/municipalities/${id}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-muted-foreground hover:text-foreground"
        >
          Voltar
        </Link>
      </div>

      {/* Progress bar — thin */}
      {totalCards > 0 && (
        <div className="mb-3 shrink-0">
          <div className="h-1 bg-white/[0.03] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-assesi-blue to-assesi-green rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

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
        <div className="flex-1 min-h-0 overflow-hidden">
          <KanbanBoardClient
            cards={formattedCards}
            municipalityId={id}
            userId={user.id}
            userRole={profile?.role || 'municipal_manager'}
            members={members}
          />
        </div>
      )}
    </div>
  )
}
