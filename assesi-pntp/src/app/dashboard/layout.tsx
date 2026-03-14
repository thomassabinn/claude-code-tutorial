import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { signOut } from '@/app/actions'
import { SidebarMainNav, SidebarBottomNav, SignOutButton } from './nav-client'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { ErrorBoundary } from '@/components/error-boundary'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  const initials = (profile?.full_name || user.email || 'U').charAt(0).toUpperCase()

  return (
    <div className="min-h-screen bg-[#0D0D0D] flex relative overflow-hidden">
      {/* Confetti background shapes — all right-side only, clear of sidebar */}
      <div className="fixed inset-0 pointer-events-none z-0" aria-hidden="true">
        <div style={{ position: 'absolute', top: '-60px', right: '-80px', width: '320px', height: '480px', backgroundColor: '#1A73E8', transform: 'rotate(18deg) skewX(-6deg)', opacity: 0.12 }} />
        <div style={{ position: 'absolute', bottom: '-80px', right: '8%', width: '260px', height: '200px', backgroundColor: '#34A853', transform: 'rotate(8deg) skewX(4deg)', opacity: 0.12 }} />
        <div style={{ position: 'absolute', top: '40%', right: '3%', width: '100px', height: '100px', backgroundColor: '#EA4335', transform: 'rotate(30deg)', opacity: 0.12 }} />
        <div style={{ position: 'absolute', top: '22%', right: '20%', width: '28px', height: '28px', backgroundColor: '#EA4335', transform: 'rotate(15deg)', opacity: 0.20 }} />
        <div style={{ position: 'absolute', top: '65%', right: '15%', width: '18px', height: '18px', backgroundColor: '#34A853', transform: 'rotate(20deg)', opacity: 0.22 }} />
        <div style={{ position: 'absolute', bottom: '20%', right: '30%', width: '14px', height: '14px', backgroundColor: '#FBBC04', transform: 'rotate(45deg)', opacity: 0.22 }} />
        <div style={{ position: 'absolute', top: '15%', right: '5%', width: '22px', height: '22px', backgroundColor: '#FBBC04', transform: 'rotate(25deg)', opacity: 0.18 }} />
      </div>
      {/* Pill Sidebar */}
      <aside className="fixed left-3 top-3 bottom-3 w-[60px] bg-[#161616] rounded-[26px] flex flex-col items-center py-4 z-50 border border-white/[0.05]">

        {/* Logo */}
        <Link href="/dashboard" className="mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden">
            <Image
              src="/logo-w.png"
              alt="Assesi"
              width={28}
              height={28}
              className="w-7 h-7 object-contain"
              priority
            />
          </div>
        </Link>

        {/* Main Navigation */}
        <SidebarMainNav />

        {/* Bottom section */}
        <div className="mt-auto flex flex-col items-center gap-1.5">
          {/* Notifications */}
          <NotificationBell userId={user.id} />

          {/* Settings + bottom nav */}
          <SidebarBottomNav />

          {/* Sign out */}
          <SignOutButton action={signOut} />

          {/* Divider */}
          <div className="w-6 h-px bg-white/[0.06] my-1" />

          {/* User Avatar */}
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile?.full_name || 'Avatar'}
              title={profile?.full_name || user.email || 'Usuário'}
              className="w-9 h-9 rounded-[10px] object-cover ring-1 ring-white/10"
            />
          ) : (
            <div
              title={profile?.full_name || user.email || 'Usuário'}
              className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center ring-1 ring-white/10"
            >
              <span className="text-white/80 font-semibold text-sm">{initials}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 ml-[76px] min-h-screen relative z-10">
        <main className="flex-1 px-8 py-6">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
