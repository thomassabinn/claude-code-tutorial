'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { User, Mail, Shield, Camera, AlertTriangle, Loader2 } from 'lucide-react'
import { updateProfile, uploadAvatar, deleteAccount } from '../actions'

interface Profile {
  id: string
  full_name: string | null
  role: string
  avatar_url: string | null
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  analyst: 'Analista',
  municipal_manager: 'Gestor Municipal',
}

const ROLE_STYLES: Record<string, string> = {
  super_admin: 'bg-assesi-blue/15 text-assesi-blue border-assesi-blue/25',
  analyst: 'bg-assesi-green/15 text-assesi-green border-assesi-green/25',
  municipal_manager: 'bg-assesi-yellow/15 text-assesi-yellow border-assesi-yellow/25',
}

export function ProfileForm({ profile, email }: { profile: Profile | null; email: string }) {
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const result = await updateProfile(formData)

    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Perfil atualizado')
      router.refresh()
    }
    setLoading(false)
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('avatar', file)

      const result = await uploadAvatar(formData)
      if (result?.error) {
        toast.error(result.error)
      } else {
        toast.success('Avatar atualizado')
        if (result?.url) setAvatarUrl(result.url)
        router.refresh()
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error(`Erro no upload: ${msg}`)
      console.error('Avatar upload error:', err)
    }
    setUploading(false)
  }

  async function handleDeleteAccount() {
    if (!confirm('Tem certeza que deseja excluir sua conta?\n\nTodos os seus dados serão permanentemente removidos. Esta ação NÃO pode ser desfeita.')) return
    if (!confirm('ÚLTIMA CONFIRMAÇÃO: Digite "excluir" mentalmente e confirme para apagar tudo.')) return

    setDeleting(true)
    const result = await deleteAccount()
    if (result?.error) {
      toast.error(result.error)
      setDeleting(false)
    }
    // If successful, redirects to /login via server action
  }

  const initials = (profile?.full_name || email || 'U').charAt(0).toUpperCase()
  const roleKey = profile?.role || 'analyst'

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Profile hero card */}
      <Card className="border-white/[0.06] bg-[#161616] overflow-hidden">
        {/* Gradient header strip */}
        <div className="h-20 bg-gradient-to-r from-assesi-blue/20 via-assesi-green/10 to-transparent" />
        <CardContent className="-mt-10 pb-6">
          <div className="flex items-end gap-4 mb-6">
            {/* Avatar with upload overlay */}
            <div className="relative group">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center ring-2 ring-[#161616] ring-offset-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-20 h-20 rounded-2xl object-cover" />
                ) : (
                  <span className="text-white/80 font-semibold text-2xl font-display">{initials}</span>
                )}
              </div>
              <div
                onClick={() => !uploading && fileInputRef.current?.click()}
                className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center cursor-pointer"
              >
                {uploading ? (
                  <Loader2 className="w-5 h-5 text-white/80 animate-spin" />
                ) : (
                  <Camera className="w-5 h-5 text-white/80" strokeWidth={1.5} />
                )}
              </div>
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-semibold text-white">{profile?.full_name || 'Sem nome'}</h2>
              <p className="text-sm text-white/40">{email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="full_name" className="text-white/60 text-xs uppercase tracking-wider">Nome completo</Label>
              <Input
                id="full_name"
                name="full_name"
                defaultValue={profile?.full_name || ''}
                placeholder="Seu nome completo"
                className="bg-white/[0.04] border-white/[0.08] focus:border-assesi-blue/50 h-11"
              />
            </div>

            {/* Email (read-only) */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-white/60 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-3 h-3" strokeWidth={1.5} />
                E-mail
              </Label>
              <Input
                id="email"
                value={email}
                disabled
                className="bg-white/[0.02] border-white/[0.05] opacity-50 cursor-not-allowed h-11"
              />
              <p className="text-[11px] text-white/25">O e-mail é vinculado à autenticação e não pode ser alterado</p>
            </div>

            {/* Role (read-only) */}
            <div className="space-y-2">
              <Label className="text-white/60 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="w-3 h-3" strokeWidth={1.5} />
                Cargo
              </Label>
              <div>
                <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium border ${ROLE_STYLES[roleKey] || 'bg-white/[0.06] text-white/60 border-white/[0.08]'}`}>
                  {ROLE_LABELS[roleKey] || roleKey}
                </span>
              </div>
            </div>

            {/* Submit */}
            <div className="flex items-center gap-3 pt-3 border-t border-white/[0.05]">
              <Button type="submit" variant="green" disabled={loading}>
                {loading ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/20 bg-[#161616]">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-destructive" strokeWidth={1.5} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-white/80">Excluir conta</h3>
              <p className="text-xs text-white/30 mt-0.5">
                Ao excluir sua conta, todos os seus dados serão permanentemente removidos. Esta ação não pode ser desfeita.
              </p>
              <Button
                variant="destructive"
                size="sm"
                className="mt-3"
                onClick={handleDeleteAccount}
                disabled={deleting}
              >
                {deleting ? 'Excluindo...' : 'Excluir minha conta'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
