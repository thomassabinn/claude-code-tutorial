import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SettingsNav } from './settings-nav'

export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const role = (profile?.role || 'analyst') as 'super_admin' | 'analyst' | 'municipal_manager'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white font-display">Configurações</h1>
        <p className="text-sm text-white/40 mt-1">Gerencie seu perfil, conta e preferências</p>
      </div>

      <div className="flex flex-col md:flex-row gap-0 md:gap-0">
        <SettingsNav role={role} />
        <div className="flex-1 md:pl-8 min-w-0">
          {children}
        </div>
      </div>
    </div>
  )
}
