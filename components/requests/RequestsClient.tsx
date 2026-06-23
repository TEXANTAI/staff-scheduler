'use client'

import { useState } from 'react'
import { useRealtime } from '@/hooks/useRealtime'

interface Props {
  initialSwaps: { id: string; status: string; reason?: string | null; created_at: string; requester?: { full_name: string } | null; target?: { full_name: string } | null }[]
  initialTimeOff: { id: string; status: string; start_date: string; end_date: string; type: string; reason?: string | null; employee?: { full_name: string; department: string } | null }[]
  companyId: string
}

const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-400',
  approved: 'bg-green-500/20 text-green-400',
  manager_approved: 'bg-green-500/20 text-green-400',
  rejected: 'bg-red-500/20 text-red-400',
  cancelled: 'bg-slate-700 text-slate-400',
}

export default function RequestsClient({ initialSwaps, initialTimeOff, companyId }: Props) {
  const [tab, setTab] = useState<'swaps' | 'timeoff'>('swaps')
  const [swaps, setSwaps] = useState(initialSwaps)
  const [timeOff, setTimeOff] = useState(initialTimeOff)
  const [actionId, setActionId] = useState('')

  async function refreshSwaps() {
    const res = await fetch('/api/swap-requests')
    if (res.ok) setSwaps(await res.json())
  }
  async function refreshTimeOff() {
    const res = await fetch('/api/time-off')
    if (res.ok) setTimeOff(await res.json())
  }

  useRealtime('swap_requests', { company_id: companyId }, refreshSwaps)
  useRealtime('time_off_requests', { company_id: companyId }, refreshTimeOff)

  async function handleSwapAction(id: string, status: 'manager_approved' | 'rejected') {
    setActionId(id)
    await fetch(`/api/swap-requests/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    await refreshSwaps()
    setActionId('')
  }

  async function handleTimeOffAction(id: string, status: 'approved' | 'rejected') {
    setActionId(id)
    await fetch(`/api/time-off/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    await refreshTimeOff()
    setActionId('')
  }

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
        {(['swaps', 'timeoff'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t === 'swaps' ? `Shift Swaps (${swaps.filter(s => s.status === 'pending').length})` : `Time Off (${timeOff.filter(t => t.status === 'pending').length})`}
          </button>
        ))}
      </div>

      {tab === 'swaps' ? (
        <div className="space-y-3">
          {swaps.length === 0 && <p className="text-slate-500 text-sm">No swap requests.</p>}
          {swaps.map(swap => (
            <div key={swap.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-white font-medium text-sm">{swap.requester?.full_name}</span>
                  <span className="text-slate-500 text-xs">→</span>
                  <span className="text-slate-300 text-sm">{swap.target?.full_name ?? 'Any colleague'}</span>
                  <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[swap.status] ?? 'bg-slate-700 text-slate-400'}`}>
                    {swap.status}
                  </span>
                </div>
                {swap.reason && <p className="text-xs text-slate-400 italic">{swap.reason}</p>}
                <p className="text-[10px] text-slate-600 mt-1">{new Date(swap.created_at).toLocaleString()}</p>
              </div>
              {swap.status === 'pending' && (
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    disabled={actionId === swap.id}
                    onClick={() => handleSwapAction(swap.id, 'manager_approved')}
                    className="px-3 py-1.5 text-xs bg-green-600/20 text-green-400 hover:bg-green-600/40 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    disabled={actionId === swap.id}
                    onClick={() => handleSwapAction(swap.id, 'rejected')}
                    className="px-3 py-1.5 text-xs bg-red-600/20 text-red-400 hover:bg-red-600/40 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {timeOff.length === 0 && <p className="text-slate-500 text-sm">No time-off requests.</p>}
          {timeOff.map(req => (
            <div key={req.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-white font-medium text-sm">{req.employee?.full_name}</span>
                  <span className="text-slate-500 text-xs">{req.employee?.department}</span>
                  <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[req.status] ?? 'bg-slate-700 text-slate-400'}`}>
                    {req.status}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {req.start_date} → {req.end_date}
                  <span className="ml-2 text-slate-500 capitalize">[{req.type}]</span>
                </p>
                {req.reason && <p className="text-xs text-slate-400 italic mt-0.5">{req.reason}</p>}
              </div>
              {req.status === 'pending' && (
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    disabled={actionId === req.id}
                    onClick={() => handleTimeOffAction(req.id, 'approved')}
                    className="px-3 py-1.5 text-xs bg-green-600/20 text-green-400 hover:bg-green-600/40 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    disabled={actionId === req.id}
                    onClick={() => handleTimeOffAction(req.id, 'rejected')}
                    className="px-3 py-1.5 text-xs bg-red-600/20 text-red-400 hover:bg-red-600/40 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
