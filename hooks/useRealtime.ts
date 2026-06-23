'use client'

import { useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

export function useRealtime(
  table: string,
  filter: Record<string, string>,
  callback: () => void
) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    const filterStr = Object.entries(filter)
      .map(([k, v]) => `${k}=eq.${v}`)
      .join(',')

    // Unique name per mount so Supabase never returns an already-subscribed channel
    const channelName = `${table}-${filterStr}-${Date.now()}`

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table, filter: filterStr || undefined },
        () => callbackRef.current()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  // Re-run only when table or filter identity changes, not callback
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, JSON.stringify(filter)])
}
