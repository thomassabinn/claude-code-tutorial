import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { EditForm } from './edit-form'

export default async function EditMunicipalityPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: municipality, error } = await supabase
    .from('municipalities')
    .select('*')
    .eq('id', id)
    .single()

  if (!municipality || error) notFound()

  return <EditForm municipality={municipality} />
}
