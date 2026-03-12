'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  User,
  Lock,
  Bell,
  Key,
  Users,
  Server,
} from 'lucide-react'

type Role = 'super_admin' | 'analyst' | 'municipal_manager'

interface NavItem {
  href: string
  icon: React.ElementType
  label: string
  description: string
  roles: Role[] | 'all'
}

interface NavSection {
  label: string
  items: NavItem[]
}

const sections: NavSection[] = [
  {
    label: 'Pessoal',
    items: [
      { href: '/dashboard/settings/profile', icon: User, label: 'Perfil', description: 'Nome, avatar e informações', roles: 'all' },
      { href: '/dashboard/settings/account', icon: Lock, label: 'Conta', description: 'Senha e segurança', roles: 'all' },
      { href: '/dashboard/settings/notifications', icon: Bell, label: 'Notificações', description: 'Alertas e preferências', roles: 'all' },
    ],
  },
  {
    label: 'Administração',
    items: [
      { href: '/dashboard/settings/api-keys', icon: Key, label: 'Chaves de API', description: 'Firecrawl e Anthropic', roles: ['super_admin'] },
      { href: '/dashboard/settings/team', icon: Users, label: 'Equipe', description: 'Usuários e permissões', roles: ['super_admin'] },
      { href: '/dashboard/settings/system', icon: Server, label: 'Sistema', description: 'Engine, integrações e cache', roles: ['super_admin'] },
    ],
  },
]

export function SettingsNav({ role }: { role: Role }) {
  const pathname = usePathname()

  return (
    <>
      {/* Desktop: vertical sidebar */}
      <nav className="hidden md:flex flex-col w-[240px] shrink-0 py-2 pr-6 border-r border-white/[0.05]">
        {sections.map((section) => {
          const visibleItems = section.items.filter(
            (item) => item.roles === 'all' || item.roles.includes(role)
          )
          if (visibleItems.length === 0) return null

          return (
            <div key={section.label} className="mb-5">
              <p className="uppercase tracking-[0.08em] text-[10px] text-white/25 px-3 mb-1.5 font-semibold">
                {section.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {visibleItems.map((item) => {
                  const isActive = pathname === item.href
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-150 ${
                        isActive
                          ? 'bg-white/[0.06] text-white'
                          : 'text-white/40 hover:text-white/70 hover:bg-white/[0.03]'
                      }`}
                    >
                      {isActive && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-assesi-blue rounded-r-full" />
                      )}
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
                        isActive ? 'bg-white/[0.08]' : 'bg-white/[0.03] group-hover:bg-white/[0.05]'
                      }`}>
                        <item.icon className="w-3.5 h-3.5" strokeWidth={isActive ? 2 : 1.5} />
                      </div>
                      <div className="min-w-0">
                        <p className={`text-[13px] leading-tight ${isActive ? 'font-medium' : ''}`}>
                          {item.label}
                        </p>
                        <p className={`text-[10px] leading-tight mt-0.5 transition-colors duration-150 ${
                          isActive ? 'text-white/30' : 'text-white/20 group-hover:text-white/30'
                        }`}>
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Mobile: horizontal scrollable tab bar */}
      <nav className="md:hidden flex gap-1 overflow-x-auto pb-4 mb-4 border-b border-white/[0.05] -mx-2 px-2 scrollbar-none">
        {sections.flatMap((section) =>
          section.items
            .filter((item) => item.roles === 'all' || item.roles.includes(role))
            .map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? 'bg-white/[0.08] text-white font-medium'
                      : 'text-white/40 hover:text-white/60'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5" strokeWidth={isActive ? 2 : 1.5} />
                  {item.label}
                </Link>
              )
            })
        )}
      </nav>
    </>
  )
}
