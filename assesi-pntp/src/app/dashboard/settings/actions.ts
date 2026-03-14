'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function updateProfile(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const full_name = formData.get('full_name') as string

  const { error } = await supabase
    .from('profiles')
    .update({ full_name })
    .eq('id', user.id)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/settings/profile')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirm_password') as string

  if (password !== confirmPassword) {
    return { error: 'As senhas não coincidem' }
  }

  if (password.length < 6) {
    return { error: 'A senha deve ter pelo menos 6 caracteres' }
  }

  const { error } = await supabase.auth.updateUser({ password })

  if (error) return { error: error.message }

  return { success: true }
}

export async function updateNotificationPreferences(preferences: Record<string, boolean>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('profiles')
    .update({ notification_preferences: preferences })
    .eq('id', user.id)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/settings/notifications')
  return { success: true }
}

// --- Super Admin only actions ---

async function requireSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'super_admin') {
    return { error: 'Sem permissão', user: null, supabase: null as never }
  }

  return { error: null, user, supabase }
}

export async function saveApiKey(formData: FormData) {
  const { error: authError, user, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  const key_name = formData.get('key_name') as string
  const key_value = formData.get('key_value') as string

  if (!key_name || !key_value) {
    return { error: 'Nome e valor da chave são obrigatórios' }
  }

  const key_hint = '****' + key_value.slice(-4)

  // Upsert: if key_name exists for this user, update; otherwise insert
  const { data: existing } = await supabase
    .from('api_keys')
    .select('id')
    .eq('user_id', user!.id)
    .eq('key_name', key_name)
    .single()

  if (existing) {
    const { error } = await supabase
      .from('api_keys')
      .update({ key_value_encrypted: key_value, key_hint, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase
      .from('api_keys')
      .insert({
        user_id: user!.id,
        key_name,
        key_value_encrypted: key_value,
        key_hint,
      })
    if (error) return { error: error.message }
  }

  revalidatePath('/dashboard/settings/api-keys')
  return { success: true }
}

export async function deleteApiKey(keyId: string) {
  const { error: authError, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  const { error } = await supabase
    .from('api_keys')
    .delete()
    .eq('id', keyId)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/settings/api-keys')
  return { success: true }
}

export async function updateUserRole(targetUserId: string, newRole: string) {
  const { error: authError, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  if (!['super_admin', 'analyst', 'municipal_manager'].includes(newRole)) {
    return { error: 'Role inválida' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ role: newRole })
    .eq('id', targetUserId)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/settings/team')
  return { success: true }
}

export async function removeUser(targetUserId: string) {
  const { error: authError, user, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  if (targetUserId === user!.id) {
    return { error: 'Você não pode remover a si mesmo' }
  }

  // Remove municipality memberships
  await supabase
    .from('municipality_members')
    .delete()
    .eq('user_id', targetUserId)

  // Remove profile (cascade will handle auth.users via FK if configured)
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', targetUserId)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/settings/team')
  return { success: true }
}

// --- Avatar upload ---

export async function uploadAvatar(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const file = formData.get('avatar') as File
  if (!file || file.size === 0) return { error: 'Nenhum arquivo selecionado' }

  if (file.size > 2 * 1024 * 1024) return { error: 'Imagem deve ter no máximo 2MB' }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return { error: 'Formato inválido. Use JPG, PNG ou WebP' }
  }

  // Convert File to Buffer for server-side Supabase upload
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const contentType = file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`
  const filePath = `${user.id}/avatar.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, buffer, {
      upsert: true,
      contentType,
    })

  if (uploadError) return { error: uploadError.message }

  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath)

  // Append cache-buster to force browser refresh
  const avatarUrl = `${publicUrl}?t=${Date.now()}`

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id)

  if (updateError) return { error: updateError.message }

  revalidatePath('/dashboard/settings/profile')
  revalidatePath('/dashboard')
  return { success: true, url: avatarUrl }
}

// --- Account deletion ---

export async function deleteAccount() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Remove municipality memberships
  await supabase
    .from('municipality_members')
    .delete()
    .eq('user_id', user.id)

  // Remove profile
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', user.id)

  if (error) return { error: error.message }

  // Sign out
  await supabase.auth.signOut()

  redirect('/login')
}

// --- System cache clear (super_admin only) ---

export async function clearSystemCache() {
  const { error: authError, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  const [pagesResult, pdfsResult] = await Promise.all([
    supabase.from('cached_pages').delete().neq('url', ''),
    supabase.from('cached_pdfs').delete().neq('url', ''),
  ])

  if (pagesResult.error) return { error: pagesResult.error.message }
  if (pdfsResult.error && pdfsResult.error.code !== '42P01') {
    // 42P01 = table doesn't exist (cached_pdfs may not exist yet)
    return { error: pdfsResult.error.message }
  }

  return { success: true }
}

// --- Invite user (super_admin only) ---

export async function inviteUser(formData: FormData) {
  const { error: authError, supabase } = await requireSuperAdmin()
  if (authError) return { error: authError }

  const email = (formData.get('email') as string)?.trim()
  const role = formData.get('role') as string

  if (!email) return { error: 'E-mail é obrigatório' }
  if (!['super_admin', 'analyst', 'municipal_manager'].includes(role)) {
    return { error: 'Cargo inválido' }
  }

  // Check if user already exists
  const { data: existingUser } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', email)
    .single()

  // Use Supabase Auth admin API to invite (requires service role key in server context)
  // For now, create via signUp with a generated password — user resets via email
  const tempPassword = crypto.randomUUID()
  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email,
    password: tempPassword,
    options: {
      data: { role },
    },
  })

  if (signUpError) {
    if (signUpError.message.includes('already registered')) {
      return { error: 'Este e-mail já está registrado' }
    }
    return { error: signUpError.message }
  }

  // Update the profile role if user was created
  if (authData.user) {
    await supabase
      .from('profiles')
      .update({ role })
      .eq('id', authData.user.id)
  }

  revalidatePath('/dashboard/settings/team')
  return { success: true, email }
}
