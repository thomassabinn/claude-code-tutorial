import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { NotificationPrefs } from './notification-prefs'

const DEFAULT_PREFERENCES = {
  analysis_completed: true,
  analysis_failed: true,
  card_status_changed: true,
  new_message: true,
  email_notifications: false,
}

export default async function NotificationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('notification_preferences')
    .eq('id', user.id)
    .single()

  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(profile?.notification_preferences as Record<string, boolean> || {}),
  }

  return <NotificationPrefs initialPreferences={preferences} />
}
