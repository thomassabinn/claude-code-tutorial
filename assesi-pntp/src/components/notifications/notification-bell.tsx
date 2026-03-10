'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Bell, CheckCheck, BarChart3, AlertTriangle, Columns3, MessageCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useRealtimeSubscription } from '@/hooks/use-realtime'

interface Notification {
  id: string
  user_id: string
  type: string
  title: string
  body: string | null
  metadata: Record<string, unknown>
  link: string | null
  is_read: boolean
  created_at: string
}

const typeIcons: Record<string, typeof Bell> = {
  analysis_completed: BarChart3,
  analysis_failed: AlertTriangle,
  card_status_changed: Columns3,
  new_message: MessageCircle,
}

const typeColors: Record<string, string> = {
  analysis_completed: 'text-assesi-green',
  analysis_failed: 'text-red-400',
  card_status_changed: 'text-assesi-blue',
  new_message: 'text-assesi-yellow',
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes}min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  return `${days}d`
}

export function NotificationBell({ userId }: { userId: string }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  // Fetch initial notifications
  useEffect(() => {
    const supabase = createClient()

    async function load() {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(15)

      if (data) {
        setNotifications(data)
        setUnreadCount(data.filter((n: Notification) => !n.is_read).length)
      }
    }

    load()
  }, [userId])

  // Realtime subscription
  useRealtimeSubscription<Notification>(
    'notifications',
    `user_id=eq.${userId}`,
    {
      onInsert: useCallback((newNotif: Notification) => {
        setNotifications(prev => [newNotif, ...prev].slice(0, 15))
        setUnreadCount(prev => prev + 1)
      }, []),
      onUpdate: useCallback((updated: Notification) => {
        setNotifications(prev => prev.map(n => n.id === updated.id ? updated : n))
        if (updated.is_read) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
      }, []),
    }
  )

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [isOpen])

  async function markAllAsRead() {
    const supabase = createClient()
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id)
    if (unreadIds.length === 0) return

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', unreadIds)

    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnreadCount(0)
  }

  async function handleClick(notif: Notification) {
    if (!notif.is_read) {
      const supabase = createClient()
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notif.id)

      setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    }

    if (notif.link) {
      setIsOpen(false)
      router.push(notif.link)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
      >
        <Bell className="w-4 h-4 text-white/60" />
        {unreadCount > 0 && (
          <div className="absolute -top-1 -right-1 min-w-[16px] h-4 rounded-full bg-red-500 flex items-center justify-center px-1">
            <span className="text-[9px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>
          </div>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-12 w-80 bg-[#1A1A1A] border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <h3 className="text-sm font-semibold text-white/90">Notificações</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1 text-[11px] text-assesi-blue hover:text-assesi-blue/80 transition-colors"
              >
                <CheckCheck className="w-3 h-3" />
                Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="max-h-[360px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-white/30 text-sm">
                Nenhuma notificação
              </div>
            ) : (
              notifications.map(notif => {
                const Icon = typeIcons[notif.type] || Bell
                const color = typeColors[notif.type] || 'text-white/60'

                return (
                  <button
                    key={notif.id}
                    onClick={() => handleClick(notif)}
                    className={`w-full text-left px-4 py-3 hover:bg-white/[0.03] transition-colors flex items-start gap-3 ${
                      !notif.is_read ? 'bg-white/[0.02]' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5`}>
                      <Icon className={`w-4 h-4 ${color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-[13px] truncate ${!notif.is_read ? 'font-semibold text-white/90' : 'text-white/60'}`}>
                          {notif.title}
                        </p>
                        {!notif.is_read && (
                          <div className="w-1.5 h-1.5 rounded-full bg-assesi-blue flex-shrink-0" />
                        )}
                      </div>
                      {notif.body && (
                        <p className="text-[11px] text-white/40 mt-0.5 truncate">{notif.body}</p>
                      )}
                      <p className="text-[10px] text-white/25 mt-1">{timeAgo(notif.created_at)}</p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
