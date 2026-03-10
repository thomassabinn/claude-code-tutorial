'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { notifyMunicipalityMembers } from '@/lib/notifications'

export async function sendMessage(municipalityId: string, content: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  if (!content.trim()) return { error: 'Mensagem vazia' }

  const { error } = await supabase.from('messages').insert({
    municipality_id: municipalityId,
    sender_id: user.id,
    content: content.trim(),
  })

  if (error) return { error: error.message }

  // Notify other municipality members
  await notifyMunicipalityMembers(supabase, municipalityId, user.id, {
    type: 'new_message',
    title: 'Nova mensagem',
    body: content.trim().substring(0, 100),
    metadata: { municipality_id: municipalityId },
    link: `/dashboard/municipalities/${municipalityId}/messages`,
  })

  revalidatePath(`/dashboard/municipalities/${municipalityId}/messages`)
  return { success: true }
}
