'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { notifyMunicipalityMembers } from '@/lib/notifications'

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

    // Notify other municipality members
    const statusLabels: Record<string, string> = {
      pending: 'Pendente', in_progress: 'Em Andamento', fixed: 'Corrigido', verified: 'Verificado'
    }
    await notifyMunicipalityMembers(supabase, card.municipality_id, user.id, {
      type: 'card_status_changed',
      title: 'Card atualizado no Kanban',
      body: `Critério movido para "${statusLabels[newStatus] || newStatus}"`,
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

  return { success: true }
}
