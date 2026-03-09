'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createMunicipality(formData: FormData) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const data = {
    name: formData.get('name') as string,
    entity_type: formData.get('entity_type') as string,
    state_code: formData.get('state_code') as string,
    ibge_code: (formData.get('ibge_code') as string) || null,
    portal_url: formData.get('portal_url') as string,
    population: formData.get('population') ? parseInt(formData.get('population') as string) : null,
  }

  const { data: municipality, error } = await supabase
    .from('municipalities')
    .insert(data)
    .select()
    .single()

  if (error) {
    return { error: error.message }
  }

  // Auto-assign the creator as analyst for this municipality
  await supabase.from('municipality_members').insert({
    municipality_id: municipality.id,
    user_id: user.id,
    role: 'analyst',
    assigned_by: user.id,
  })

  revalidatePath('/dashboard/municipalities')
  redirect(`/dashboard/municipalities/${municipality.id}`)
}

export async function updateMunicipality(id: string, formData: FormData) {
  const supabase = await createClient()

  const data = {
    name: formData.get('name') as string,
    entity_type: formData.get('entity_type') as string,
    state_code: formData.get('state_code') as string,
    ibge_code: (formData.get('ibge_code') as string) || null,
    portal_url: formData.get('portal_url') as string,
    population: formData.get('population') ? parseInt(formData.get('population') as string) : null,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase
    .from('municipalities')
    .update(data)
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/dashboard/municipalities')
  revalidatePath(`/dashboard/municipalities/${id}`)
  redirect(`/dashboard/municipalities/${id}`)
}

export async function deleteMunicipality(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('municipalities')
    .delete()
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/dashboard/municipalities')
  redirect('/dashboard/municipalities')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
