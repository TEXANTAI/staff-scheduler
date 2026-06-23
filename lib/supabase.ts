import { createBrowserClient } from '@supabase/ssr'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createBrowserClient(url, key)

export interface Entry {
  id: number
  item_name: string
  expected_qty: number
  actual_qty: number
  variance: number
  notes: string | null
  logged_by: string
  logged_at: string
}

export function variancePct(entry: Entry): number | null {
  if (entry.expected_qty === 0) return entry.variance !== 0 ? Infinity : 0
  return Math.abs(entry.variance / entry.expected_qty) * 100
}

export function needsReview(entry: Entry): boolean {
  const pct = variancePct(entry)
  return pct === null ? false : pct > 10
}
