'use client'

import { useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface RealtimeCallbacks<T = Record<string, unknown>> {
  onInsert?: (record: T) => void
  onUpdate?: (record: T) => void
  onDelete?: (record: T) => void
}

export function useRealtimeSubscription<T = Record<string, unknown>>(
  table: string,
  filter: string | undefined,
  callbacks: RealtimeCallbacks<T>
) {
  const callbacksRef = useRef(callbacks)
  callbacksRef.current = callbacks

  const stableFilter = filter

  useEffect(() => {
    const supabase = createClient()
    const channelName = `realtime-${table}-${stableFilter || 'all'}-${Date.now()}`

    const pgChangesConfig: {
      event: '*'
      schema: string
      table: string
      filter?: string
    } = {
      event: '*',
      schema: 'public',
      table,
    }

    if (stableFilter) {
      pgChangesConfig.filter = stableFilter
    }

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', pgChangesConfig, (payload) => {
        if (payload.eventType === 'INSERT' && callbacksRef.current.onInsert) {
          callbacksRef.current.onInsert(payload.new as T)
        } else if (payload.eventType === 'UPDATE' && callbacksRef.current.onUpdate) {
          callbacksRef.current.onUpdate(payload.new as T)
        } else if (payload.eventType === 'DELETE' && callbacksRef.current.onDelete) {
          callbacksRef.current.onDelete(payload.old as T)
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [table, stableFilter])
}
