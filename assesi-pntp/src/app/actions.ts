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

export async function deleteAnalysis(analysisId: string, municipalityId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Check user role — only super_admin and analyst can delete
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || (profile.role !== 'super_admin' && profile.role !== 'analyst')) {
    return { error: 'Sem permissão para excluir análises' }
  }

  // Delete child records in dependency order before deleting the analysis
  const { data: criteriaResults } = await supabase
    .from('analysis_criteria_results')
    .select('id')
    .eq('analysis_id', analysisId)

  if (criteriaResults && criteriaResults.length > 0) {
    const resultIds = criteriaResults.map(r => r.id)
    const { error: vsError } = await supabase
      .from('analysis_verification_scores')
      .delete()
      .in('criteria_result_id', resultIds)
    if (vsError) return { error: `Erro ao excluir pontuações: ${vsError.message}` }
  }

  const { error: crError } = await supabase
    .from('analysis_criteria_results')
    .delete()
    .eq('analysis_id', analysisId)
  if (crError) return { error: `Erro ao excluir resultados: ${crError.message}` }

  const { error: fcError } = await supabase
    .from('criteria_fix_cards')
    .delete()
    .eq('analysis_id', analysisId)
  if (fcError) return { error: `Erro ao excluir cards: ${fcError.message}` }

  // Delete the analysis itself
  const { error } = await supabase
    .from('analyses')
    .delete()
    .eq('id', analysisId)

  if (error) return { error: error.message }

  revalidatePath(`/dashboard/municipalities/${municipalityId}`)
  return { success: true }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
