import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { MessagesClient } from './messages-client'

export default async function MessagesPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: municipality } = await supabase
    .from('municipalities')
    .select('id, name')
    .eq('id', id)
    .single()

  if (!municipality) notFound()

  // Fetch messages with sender profiles
  const { data: messages } = await supabase
    .from('messages')
    .select('id, content, created_at, sender_id')
    .eq('municipality_id', id)
    .order('created_at', { ascending: true })
    .limit(100)

  // Fetch profiles for all senders
  const senderIds = [...new Set((messages || []).map(m => m.sender_id))]
  const { data: profiles } = senderIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', senderIds)
    : { data: [] }

  // Fetch all municipality members for profile resolution on new Realtime messages
  const { data: members } = await supabase
    .from('municipality_members')
    .select('user_id')
    .eq('municipality_id', id)

  const memberIds = [...new Set([
    ...(members || []).map(m => m.user_id),
    ...senderIds,
  ])]

  const { data: allProfiles } = memberIds.length > 0
    ? await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', memberIds)
    : { data: [] }

  const profileMap: Record<string, string> = {}
  for (const p of allProfiles || []) {
    profileMap[p.id] = p.full_name || 'Usuário'
  }

  return (
    <div className="flex flex-col h-[calc(100vh-64px-48px)]">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <Link href={`/dashboard/municipalities/${id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span>/</span>
        <span className="text-foreground">Mensagens</span>
      </div>

      <MessagesClient
        municipalityId={id}
        municipalityName={municipality.name}
        currentUserId={user.id}
        initialMessages={(messages || []).map(m => ({
          ...m,
          senderName: profileMap[m.sender_id] || 'Usuário',
        }))}
        profileMap={profileMap}
      />
    </div>
  )
}
