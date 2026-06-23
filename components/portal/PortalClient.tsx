'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import type { Employee, ScheduleWithDetails } from '@/lib/types'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const TABS = ['Schedule', 'Swap', 'Time Off', 'Availability'] as const

interface Props {
  employee: Employee
  companyName: string
  initialSchedules: ScheduleWithDetails[]
  initialAvailability: { day_of_week: number; is_available: boolean; preferred_shift_id: string | null }[]
  initialSwaps: { id: string; reason: string | null; status: string; created_at: string }[]
  initialTimeOff: { id: string; start_date: string; end_date: string; type: string; status: string }[]
  colleagues: Pick<Employee, 'id' | 'full_name' | 'department'>[]
}

export default function PortalClient({ employee, companyName, initialSchedules, initialAvailability, initialSwaps, initialTimeOff, colleagues }: Props) {
  const router = useRouter()
  const [tab, setTab] = useState<typeof TABS[number]>('Schedule')
  const [schedules] = useState<ScheduleWithDetails[]>(initialSchedules)
  const [avail, setAvail] = useState(
    DAYS.map((_, i) => initialAvailability.find(a => a.day_of_week === i) ?? { day_of_week: i, is_available: true, preferred_shift_id: null })
  )
  const [swapForm, setSwapForm] = useState({ schedule_id: '', target_id: '', reason: '' })
  const [timeOffForm, setTimeOffForm] = useState({ start_date: '', end_date: '', type: 'annual', reason: '' })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  async function handleSwapSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const res = await fetch('/api/swap-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requester_schedule_id: swapForm.schedule_id, target_id: swapForm.target_id, reason: swapForm.reason, company_id: employee.company_id }),
    })
    const data = await res.json()
    setMessage(res.ok ? 'Swap request submitted!' : data.error)
    if (res.ok) setSwapForm({ schedule_id: '', target_id: '', reason: '' })
    setSubmitting(false)
  }

  async function handleTimeOffSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const res = await fetch('/api/time-off', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...timeOffForm, company_id: employee.company_id }),
    })
    const data = await res.json()
    setMessage(res.ok ? 'Time-off request submitted!' : data.error)
    if (res.ok) setTimeOffForm({ start_date: '', end_date: '', type: 'annual', reason: '' })
    setSubmitting(false)
  }

  async function handleAvailSave() {
    setSubmitting(true)
    const res = await fetch('/api/availability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(avail.map(a => ({ day_of_week: a.day_of_week, is_available: a.is_available, preferred_shift_id: a.preferred_shift_id ?? null }))),
    })
    setMessage(res.ok ? 'Availability saved!' : 'Failed to save')
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="bg-[#0F172A] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-sm">{companyName}</h1>
          <p className="text-xs text-slate-400">{employee.preferred_name ?? employee.full_name} · {employee.department}</p>
        </div>
        <button onClick={handleSignOut} className="text-xs text-slate-400 hover:text-white">Sign out</button>
      </header>

      {/* Tab bar */}
      <div className="flex overflow-x-auto border-b border-slate-800 bg-slate-900">
        {TABS.map(t => (
          <button key={t} onClick={() => { setTab(t); setMessage('') }}
            className={`flex-shrink-0 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-white'}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="max-w-lg mx-auto px-4 py-6">
        {message && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm ${message.includes('!') ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
            {message}
          </div>
        )}

        {tab === 'Schedule' && (
          <div className="space-y-3">
            <h2 className="font-semibold text-base">My Schedule (Next 2 Weeks)</h2>
            {schedules.length === 0 && <p className="text-slate-400 text-sm">No published shifts yet.</p>}
            {schedules.map(s => {
              const tmpl = s.shift_template
              return (
                <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4"
                  style={{ borderLeft: `4px solid ${tmpl?.color ?? '#64748B'}` }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium">{new Date(s.schedule_date).toLocaleDateString('en-MY', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                    {s.status === 'swapped' && <span className="text-xs text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-full">Swapped</span>}
                  </div>
                  {tmpl ? (
                    <p className="text-slate-300 text-sm">{tmpl.name} · {tmpl.start_time.slice(0,5)}–{tmpl.end_time.slice(0,5)}{tmpl.crosses_midnight ? '+' : ''}</p>
                  ) : (
                    <p className="text-slate-500 text-sm">Shift details unavailable</p>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {tab === 'Swap' && (
          <div>
            <h2 className="font-semibold text-base mb-4">Request Shift Swap</h2>
            <form onSubmit={handleSwapSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">My shift to swap</label>
                <select required value={swapForm.schedule_id} onChange={e => setSwapForm(p => ({ ...p, schedule_id: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm">
                  <option value="">Select a shift…</option>
                  {schedules.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.schedule_date} – {s.shift_template?.name ?? 'Shift'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Swap with colleague (optional)</label>
                <select value={swapForm.target_id} onChange={e => setSwapForm(p => ({ ...p, target_id: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm">
                  <option value="">Any available colleague</option>
                  {colleagues.map(c => <option key={c.id} value={c.id}>{c.full_name} ({c.department})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Reason</label>
                <textarea rows={3} value={swapForm.reason} onChange={e => setSwapForm(p => ({ ...p, reason: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm resize-none" placeholder="Optional reason…" />
              </div>
              <button type="submit" disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                {submitting ? 'Submitting…' : 'Submit Swap Request'}
              </button>
            </form>

            {initialSwaps.length > 0 && (
              <div className="mt-6">
                <h3 className="font-medium text-sm mb-3">My Swap History</h3>
                {initialSwaps.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2 border-b border-slate-800 text-xs">
                    <span className="text-slate-300">{s.reason || 'No reason'}</span>
                    <span className={`px-2 py-0.5 rounded-full font-medium ${s.status === 'manager_approved' ? 'bg-green-500/20 text-green-400' : s.status === 'rejected' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'Time Off' && (
          <div>
            <h2 className="font-semibold text-base mb-4">Request Time Off</h2>
            <form onSubmit={handleTimeOffSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Start Date</label>
                  <input type="date" required value={timeOffForm.start_date} onChange={e => setTimeOffForm(p => ({ ...p, start_date: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">End Date</label>
                  <input type="date" required value={timeOffForm.end_date} onChange={e => setTimeOffForm(p => ({ ...p, end_date: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Type</label>
                <select value={timeOffForm.type} onChange={e => setTimeOffForm(p => ({ ...p, type: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm">
                  <option value="annual">Annual Leave</option>
                  <option value="sick">Medical Leave (MC)</option>
                  <option value="emergency">Emergency Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Reason</label>
                <textarea rows={3} value={timeOffForm.reason} onChange={e => setTimeOffForm(p => ({ ...p, reason: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm resize-none" />
              </div>
              <button type="submit" disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                {submitting ? 'Submitting…' : 'Submit Request'}
              </button>
            </form>

            {initialTimeOff.length > 0 && (
              <div className="mt-6 space-y-2">
                <h3 className="font-medium text-sm mb-3">My Requests</h3>
                {initialTimeOff.map((r) => (
                  <div key={r.id} className="bg-slate-900 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-white">{r.start_date} → {r.end_date}</p>
                      <p className="text-xs text-slate-400 capitalize">{r.type}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.status === 'approved' ? 'bg-green-500/20 text-green-400' : r.status === 'rejected' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'Availability' && (
          <div>
            <h2 className="font-semibold text-base mb-4">My Weekly Availability</h2>
            <div className="space-y-3">
              {DAYS.map((day, i) => (
                <div key={day} className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex items-center gap-4">
                  <span className="w-8 text-sm font-medium text-slate-300">{day}</span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div
                      onClick={() => setAvail(prev => prev.map((a, idx) => idx === i ? { ...a, is_available: !a.is_available } : a))}
                      className={`w-10 h-5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${avail[i].is_available ? 'bg-blue-600' : 'bg-slate-700'}`}
                    >
                      <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${avail[i].is_available ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                    <span className="text-sm text-slate-400">{avail[i].is_available ? 'Available' : 'Unavailable'}</span>
                  </label>
                </div>
              ))}
            </div>
            <button onClick={handleAvailSave} disabled={submitting}
              className="mt-6 w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
              {submitting ? 'Saving…' : 'Save Availability'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
