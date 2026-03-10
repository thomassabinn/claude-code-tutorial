'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Building2,
  BarChart3,
  Columns3,
  Settings,
  Plus,
  FileText,
  LogOut,
} from 'lucide-react'

const mainNavItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { href: '/dashboard/municipalities', icon: Building2, label: 'Municípios' },
  { href: '/dashboard/analyses', icon: BarChart3, label: 'Análises' },
  { href: '/dashboard/reports', icon: FileText, label: 'Relatórios' },
  { href: '/dashboard/kanban', icon: Columns3, label: 'Kanban' },
]

const bottomNavItems = [
  { href: '/dashboard/settings', icon: Settings, label: 'Configurações' },
]

function NavButton({ href, icon: Icon, label, exact }: {
  href: string
  icon: React.ElementType
  label: string
  exact?: boolean
}) {
  const pathname = usePathname()
  const isActive = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(href + '/')

  return (
    <Link
      href={href}
      title={label}
      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
        isActive
          ? 'bg-white/[0.10] text-white'
          : 'text-white/35 hover:text-white/60 hover:bg-white/[0.06]'
      }`}
    >
      <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2 : 1.5} />
    </Link>
  )
}

export function SidebarMainNav() {
  return (
    <nav className="flex flex-col items-center gap-1.5 flex-1">
      {mainNavItems.map((item) => (
        <NavButton key={item.href} {...item} />
      ))}
    </nav>
  )
}

export function SidebarBottomNav() {
  return (
    <div className="flex flex-col items-center gap-1.5">
      {bottomNavItems.map((item) => (
        <NavButton key={item.href} {...item} />
      ))}
    </div>
  )
}

export function NewMunicipalityButton() {
  return (
    <Link
      href="/dashboard/municipalities/new"
      title="Novo Município"
      className="w-10 h-10 rounded-[10px] bg-white/[0.08] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.12] transition-all duration-200 mb-3"
    >
      <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
    </Link>
  )
}

export function SignOutButton({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action}>
      <button
        type="submit"
        title="Sair"
        className="w-10 h-10 rounded-xl flex items-center justify-center text-white/25 hover:text-white/50 hover:bg-white/[0.06] transition-all duration-200"
      >
        <LogOut className="w-[16px] h-[16px]" strokeWidth={1.5} />
      </button>
    </form>
  )
}
