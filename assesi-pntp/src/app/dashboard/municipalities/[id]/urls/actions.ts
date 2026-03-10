'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function saveUrlMapping(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const municipalityId = formData.get('municipality_id') as string
  const criterionCode = formData.get('criterion_code') as string
  const url = formData.get('url') as string
  const existingId = formData.get('existing_id') as string | null

  if (!municipalityId || !criterionCode || !url) {
    return { error: 'Dados obrigatórios não preenchidos' }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { error: 'URL deve começar com http:// ou https://' }
    }
  } catch {
    return { error: 'URL inválida — use o formato https://...' }
  }

  if (existingId) {
    // Update existing mapping
    const { error } = await supabase
      .from('url_dictionaries')
      .update({
        url,
        mapped_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingId)

    if (error) return { error: error.message }
    revalidatePath(`/dashboard/municipalities/${municipalityId}/urls`)
    return { id: existingId }
  } else {
    // Create new mapping
    const { data, error } = await supabase
      .from('url_dictionaries')
      .insert({
        municipality_id: municipalityId,
        criterion_code: criterionCode,
        url,
        url_type: 'direct',
        status: 'active',
        mapped_by: user.id,
        mapped_method: 'manual',
      })
      .select('id')
      .single()

    if (error) return { error: error.message }
    revalidatePath(`/dashboard/municipalities/${municipalityId}/urls`)
    return { id: data.id }
  }
}

export async function deleteUrlMapping(mappingId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Get the municipality_id for revalidation
  const { data: mapping } = await supabase
    .from('url_dictionaries')
    .select('municipality_id')
    .eq('id', mappingId)
    .single()

  const { error } = await supabase
    .from('url_dictionaries')
    .delete()
    .eq('id', mappingId)

  if (error) return { error: error.message }

  if (mapping) {
    revalidatePath(`/dashboard/municipalities/${mapping.municipality_id}/urls`)
  }
  return { success: true }
}
