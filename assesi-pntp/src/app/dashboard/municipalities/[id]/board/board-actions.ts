'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { notifyMunicipalityMembers } from '@/lib/notifications'

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  in_progress: 'Em Correção',
  fixed: 'Corrigido',
  verified: 'Verificado',
}

export async function updateCardStatus(
  cardId: string,
  newStatus: 'pending' | 'in_progress' | 'fixed' | 'verified',
  userId: string
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const updateData: Record<string, unknown> = {
    status: newStatus,
    updated_at: new Date().toISOString(),
  }

  if (newStatus === 'fixed') {
    updateData.fixed_at = new Date().toISOString()
  } else if (newStatus === 'verified') {
    updateData.verified_at = new Date().toISOString()
    updateData.verified_by = user.id
  }

  const { error } = await supabase
    .from('criteria_fix_cards')
    .update(updateData)
    .eq('id', cardId)

  if (error) return { error: error.message }

  // Log activity
  await supabase.from('card_activity').insert({
    card_id: cardId,
    actor_id: user.id,
    action: `moved_to_${newStatus}`,
    details: { from_status: null, to_status: newStatus },
  })

  // Get municipality_id for revalidation + notifications
  const { data: card } = await supabase
    .from('criteria_fix_cards')
    .select('municipality_id')
    .eq('id', cardId)
    .single()

  if (card) {
    revalidatePath(`/dashboard/municipalities/${card.municipality_id}/board`)

    await notifyMunicipalityMembers(supabase, card.municipality_id, user.id, {
      type: 'card_status_changed',
      title: 'Card atualizado no Kanban',
      body: `Critério movido para "${STATUS_LABELS[newStatus] || newStatus}"`,
      metadata: { municipality_id: card.municipality_id, card_id: cardId },
      link: `/dashboard/municipalities/${card.municipality_id}/board`,
    })
  }

  return { success: true }
}

export async function addComment(
  cardId: string,
  userId: string,
  content: string
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('card_comments')
    .insert({
      card_id: cardId,
      author_id: user.id,
      content,
    })

  if (error) return { error: error.message }

  // Log activity
  await supabase.from('card_activity').insert({
    card_id: cardId,
    actor_id: user.id,
    action: 'commented',
    details: { content_preview: content.substring(0, 100) },
  })

  // Get municipality_id for notifications
  const { data: card } = await supabase
    .from('criteria_fix_cards')
    .select('municipality_id')
    .eq('id', cardId)
    .single()

  if (card) {
    await notifyMunicipalityMembers(supabase, card.municipality_id, user.id, {
      type: 'card_status_changed',
      title: 'Novo comentário no Kanban',
      body: content.substring(0, 80) + (content.length > 80 ? '...' : ''),
      metadata: { municipality_id: card.municipality_id, card_id: cardId },
      link: `/dashboard/municipalities/${card.municipality_id}/board`,
    })
  }

  return { success: true }
}

export async function fetchCardComments(cardId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado', comments: [] }

  const { data: comments, error } = await supabase
    .from('card_comments')
    .select('id, content, created_at, author_id')
    .eq('card_id', cardId)
    .order('created_at', { ascending: true })

  if (error) return { error: error.message, comments: [] }

  // Fetch author profiles
  const authorIds = [...new Set((comments || []).map(c => c.author_id))]
  const { data: profiles } = authorIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', authorIds)
    : { data: [] }

  const profileMap: Record<string, { full_name: string | null; avatar_url: string | null }> = {}
  for (const p of profiles || []) {
    profileMap[p.id] = { full_name: p.full_name, avatar_url: p.avatar_url }
  }

  return {
    comments: (comments || []).map(c => ({
      id: c.id,
      content: c.content,
      createdAt: c.created_at,
      authorId: c.author_id,
      authorName: profileMap[c.author_id]?.full_name || 'Usuário',
      authorAvatar: profileMap[c.author_id]?.avatar_url || null,
    })),
  }
}

export async function fetchCardActivity(cardId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado', activities: [] }

  const { data: activities, error } = await supabase
    .from('card_activity')
    .select('id, action, details, created_at, actor_id')
    .eq('card_id', cardId)
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) return { error: error.message, activities: [] }

  // Fetch actor profiles
  const actorIds = [...new Set((activities || []).map(a => a.actor_id))]
  const { data: profiles } = actorIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', actorIds)
    : { data: [] }

  const profileMap: Record<string, { full_name: string | null; avatar_url: string | null }> = {}
  for (const p of profiles || []) {
    profileMap[p.id] = { full_name: p.full_name, avatar_url: p.avatar_url }
  }

  return {
    activities: (activities || []).map(a => ({
      id: a.id,
      action: a.action,
      details: a.details as Record<string, unknown> | null,
      createdAt: a.created_at,
      actorId: a.actor_id,
      actorName: profileMap[a.actor_id]?.full_name || 'Usuário',
      actorAvatar: profileMap[a.actor_id]?.avatar_url || null,
    })),
  }
}

export async function assignCard(cardId: string, assigneeId: string | null) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('criteria_fix_cards')
    .update({
      assigned_to: assigneeId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', cardId)

  if (error) return { error: error.message }

  // Log activity
  await supabase.from('card_activity').insert({
    card_id: cardId,
    actor_id: user.id,
    action: assigneeId ? 'assigned' : 'unassigned',
    details: { assigned_to: assigneeId },
  })

  // Get municipality_id for revalidation
  const { data: card } = await supabase
    .from('criteria_fix_cards')
    .select('municipality_id')
    .eq('id', cardId)
    .single()

  if (card) {
    revalidatePath(`/dashboard/municipalities/${card.municipality_id}/board`)

    if (assigneeId) {
      await notifyMunicipalityMembers(supabase, card.municipality_id, user.id, {
        type: 'card_status_changed',
        title: 'Card atribuído no Kanban',
        body: 'Um critério foi atribuído a um membro da equipe',
        metadata: { municipality_id: card.municipality_id, card_id: cardId },
        link: `/dashboard/municipalities/${card.municipality_id}/board`,
      })
    }
  }

  return { success: true }
}

/**
 * One-time cleanup: deduplicate fix cards for a municipality.
 * Keeps the most progressed card per criteria_id, deletes all others.
 */
export async function deduplicateFixCards(municipalityId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado', deleted: 0 }

  const { data: allCards, error } = await supabase
    .from('criteria_fix_cards')
    .select('id, criteria_id, status, created_at')
    .eq('municipality_id', municipalityId)
    .order('created_at', { ascending: true })

  if (error) return { error: error.message, deleted: 0 }
  if (!allCards || allCards.length === 0) return { deleted: 0 }

  const STATUS_RANK: Record<string, number> = {
    verified: 4, fixed: 3, in_progress: 2, pending: 1,
  }

  // Group by criteria_id, keep the most progressed card
  const groups = new Map<string, typeof allCards>()
  for (const card of allCards) {
    const group = groups.get(card.criteria_id) || []
    group.push(card)
    groups.set(card.criteria_id, group)
  }

  const idsToDelete: string[] = []
  for (const [, cards] of groups) {
    if (cards.length <= 1) continue
    cards.sort((a, b) => (STATUS_RANK[b.status] || 0) - (STATUS_RANK[a.status] || 0))
    for (let i = 1; i < cards.length; i++) {
      idsToDelete.push(cards[i].id)
    }
  }

  if (idsToDelete.length > 0) {
    for (let i = 0; i < idsToDelete.length; i += 200) {
      const batch = idsToDelete.slice(i, i + 200)
      await supabase.from('criteria_fix_cards').delete().in('id', batch)
    }
  }

  return { deleted: idsToDelete.length, remaining: allCards.length - idsToDelete.length }
}
