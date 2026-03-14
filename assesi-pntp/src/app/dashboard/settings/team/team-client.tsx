'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Users, Shield, Building2, Trash2, Search, Crown, UserCheck, Building, UserPlus, Mail, Loader2, ChevronDown } from 'lucide-react'
import { updateUserRole, removeUser, inviteUser } from '../actions'

interface UserMembership {
  id: string
  name: string
  role: string
}

interface TeamUser {
  id: string
  full_name: string | null
  role: string
  avatar_url: string | null
  municipalities: UserMembership[]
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

const ROLE_ICONS: Record<string, React.ElementType> = {
  super_admin: Crown,
  analyst: UserCheck,
  municipal_manager: Building,
}

export function TeamClient({ users, currentUserId }: { users: TeamUser[]; currentUserId: string }) {
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showInvite, setShowInvite] = useState(false)
  const [inviting, setInviting] = useState(false)
  const router = useRouter()

  const filteredUsers = useMemo(() => {
    if (!search.trim()) return users
    const q = search.toLowerCase()
    return users.filter(u =>
      (u.full_name || '').toLowerCase().includes(q) ||
      ROLE_LABELS[u.role]?.toLowerCase().includes(q)
    )
  }, [users, search])

  const roleCounts = useMemo(() => ({
    super_admin: users.filter(u => u.role === 'super_admin').length,
    analyst: users.filter(u => u.role === 'analyst').length,
    municipal_manager: users.filter(u => u.role === 'municipal_manager').length,
  }), [users])

  async function handleRoleChange(userId: string, newRole: string) {
    setLoadingId(userId)
    const result = await updateUserRole(userId, newRole)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Role atualizada')
      router.refresh()
    }
    setLoadingId(null)
  }

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setInviting(true)

    const formData = new FormData(e.currentTarget)
    const result = await inviteUser(formData)

    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success(`Convite enviado para ${result?.email}`)
      e.currentTarget.reset()
      setShowInvite(false)
      router.refresh()
    }
    setInviting(false)
  }

  async function handleRemove(userId: string, userName: string) {
    if (!confirm(`Remover ${userName || 'este usuário'}?\n\nTodos os vínculos com municípios serão removidos. Esta ação não pode ser desfeita.`)) return
    setLoadingId(userId)
    const result = await removeUser(userId)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Usuário removido')
      router.refresh()
    }
    setLoadingId(null)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        {(['super_admin', 'analyst', 'municipal_manager'] as const).map((role) => {
          const Icon = ROLE_ICONS[role]
          return (
            <div key={role} className="rounded-xl bg-white/[0.03] border border-white/[0.05] px-3 py-3 flex items-center gap-2.5">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                role === 'super_admin' ? 'bg-assesi-blue/10' :
                role === 'analyst' ? 'bg-assesi-green/10' : 'bg-assesi-yellow/10'
              }`}>
                <Icon className={`w-3.5 h-3.5 ${
                  role === 'super_admin' ? 'text-assesi-blue' :
                  role === 'analyst' ? 'text-assesi-green' : 'text-assesi-yellow'
                }`} strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-lg font-semibold text-white/80 font-display leading-none">{roleCounts[role]}</p>
                <p className="text-[10px] text-white/30">{ROLE_LABELS[role]}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Invite user */}
      {showInvite ? (
        <Card className="border-assesi-blue/20 bg-[#161616]">
          <CardContent className="pt-5">
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <UserPlus className="w-4 h-4 text-assesi-blue" strokeWidth={1.5} />
                <h3 className="text-sm font-medium text-white/80">Convidar membro</h3>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email" className="text-[10px] text-white/30 uppercase tracking-wider">E-mail</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" strokeWidth={1.5} />
                    <Input
                      id="invite-email"
                      name="email"
                      type="email"
                      placeholder="nome@exemplo.com"
                      required
                      className="bg-white/[0.04] border-white/[0.08] h-10 text-sm pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-role" className="text-[10px] text-white/30 uppercase tracking-wider">Cargo</Label>
                  <select
                    id="invite-role"
                    name="role"
                    defaultValue="analyst"
                    className="h-10 px-3 rounded-md bg-white/[0.04] border border-white/[0.08] text-sm text-white/70 cursor-pointer"
                  >
                    <option value="analyst">Analista</option>
                    <option value="municipal_manager">Gestor Municipal</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" variant="green" size="sm" disabled={inviting}>
                  {inviting ? <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />Enviando...</> : 'Enviar convite'}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowInvite(false)} className="text-white/40">
                  Cancelar
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Button
          variant="outline"
          className="w-full border-dashed border-white/[0.08] hover:border-assesi-blue/30 hover:bg-assesi-blue/[0.04] text-white/40 hover:text-assesi-blue transition-all h-11"
          onClick={() => setShowInvite(true)}
        >
          <UserPlus className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Convidar membro
        </Button>
      )}

      {/* Users list */}
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-4 h-4 text-white/40" strokeWidth={1.5} />
              Membros
            </CardTitle>
            {/* Search */}
            <div className="relative w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" strokeWidth={1.5} />
              <Input
                placeholder="Buscar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-white/[0.04] border-white/[0.06] h-8 text-xs pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Table header */}
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 px-3 py-2 text-[10px] uppercase tracking-[0.08em] text-white/20 font-semibold border-b border-white/[0.05]">
            <span>Usuário</span>
            <span>Cargo</span>
            <span className="w-8" />
          </div>

          <div className="divide-y divide-white/[0.04]">
            {filteredUsers.map((user) => {
              const isCurrentUser = user.id === currentUserId
              const initials = (user.full_name || 'U').charAt(0).toUpperCase()
              return (
                <div key={user.id} className="grid grid-cols-[1fr_auto_auto] gap-4 items-center py-3 px-3 group hover:bg-white/[0.02] rounded-lg transition-colors">
                  {/* User info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-white/15 to-white/5 flex items-center justify-center ring-1 ring-white/10 shrink-0">
                      <span className="text-white/70 font-medium text-xs">{initials}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-white/80 truncate">
                        {user.full_name || 'Sem nome'}
                        {isCurrentUser && <span className="text-[10px] text-white/25 ml-1">(você)</span>}
                      </p>
                      {user.municipalities.length > 0 && (
                        <p className="text-[11px] text-white/25 truncate flex items-center gap-1">
                          <Building2 className="w-3 h-3 shrink-0" strokeWidth={1.5} />
                          {user.municipalities.map(m => m.name).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Role */}
                  <select
                    value={user.role}
                    onChange={(e) => handleRoleChange(user.id, e.target.value)}
                    disabled={isCurrentUser || loadingId === user.id}
                    className={`text-[11px] px-2 py-1 rounded-md border cursor-pointer transition-colors ${
                      ROLE_STYLES[user.role] || 'bg-white/[0.06] text-white/60 border-white/[0.08]'
                    } ${isCurrentUser ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="analyst">Analista</option>
                    <option value="municipal_manager">Gestor Municipal</option>
                  </select>

                  {/* Remove */}
                  <div className="w-8 flex justify-center">
                    {!isCurrentUser ? (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleRemove(user.id, user.full_name || '')}
                        disabled={loadingId === user.id}
                        className="opacity-0 group-hover:opacity-100 text-white/20 hover:text-destructive transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    ) : <div className="w-6" />}
                  </div>
                </div>
              )
            })}
          </div>

          {filteredUsers.length === 0 && (
            <div className="text-center py-8">
              <p className="text-sm text-white/30">{search ? 'Nenhum resultado' : 'Nenhum usuário'}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
