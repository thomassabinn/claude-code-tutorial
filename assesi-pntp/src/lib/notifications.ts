import type { SupabaseClient } from '@supabase/supabase-js'

interface CreateNotificationParams {
  userId: string
  type: 'analysis_completed' | 'analysis_failed' | 'card_status_changed' | 'new_message'
  title: string
  body?: string
  metadata?: Record<string, unknown>
  link?: string
}

export async function createNotification(
  supabase: SupabaseClient,
  params: CreateNotificationParams
) {
  const { error } = await supabase.from('notifications').insert({
    user_id: params.userId,
    type: params.type,
    title: params.title,
    body: params.body || null,
    metadata: params.metadata || {},
    link: params.link || null,
    is_read: false,
  })

  if (error) {
    console.error(`[Notifications] Insert failed for user ${params.userId}:`, error.message)
  }
}

export async function notifyMunicipalityMembers(
  supabase: SupabaseClient,
  municipalityId: string,
  excludeUserId: string,
  notification: Omit<CreateNotificationParams, 'userId'>
) {
  const { data: members } = await supabase
    .from('municipality_members')
    .select('user_id')
    .eq('municipality_id', municipalityId)
    .neq('user_id', excludeUserId)

  for (const member of members || []) {
    await createNotification(supabase, {
      ...notification,
      userId: member.user_id,
    })
  }
}
